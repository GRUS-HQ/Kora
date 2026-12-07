import { Hono } from "hono";
import { authMiddleware, type AuthVariables } from "../auth/middleware";
import { apiError } from "../lib/http";
import { isValidDateString } from "../lib/dates";
import type { EnvBindings } from "../types";

type StatsEnv = { Bindings: EnvBindings; Variables: AuthVariables };

const DEFAULT_WINDOW_DAYS = 30;

function toIsoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/** Default period: the last 30 days up to and including today (UTC). */
function defaultWindow(): { from: string; to: string } {
	const to = new Date();
	const from = new Date(to.getTime() - (DEFAULT_WINDOW_DAYS - 1) * 86_400_000);
	return { from: toIsoDate(from), to: toIsoDate(to) };
}

const round2 = (value: number | null): number | null =>
	value === null ? null : Math.round(value * 100) / 100;

interface DailyAggregateRow {
	days_logged: number;
	avg_sleep_hours: number | null;
	total_water_ml: number | null;
	total_steps: number | null;
	total_exercise_min: number | null;
	total_study_min: number | null;
	total_screen_hours: number | null;
	junk_days: number | null;
}

interface WeightEdgeRow {
	weight_kg: number;
}

interface WeightAggregateRow {
	entries: number;
	min_kg: number | null;
	max_kg: number | null;
	avg_kg: number | null;
}

export const statsRoutes = new Hono<StatsEnv>();

statsRoutes.get("/summary", authMiddleware, async (c) => {
	const fromParam = c.req.query("from");
	const toParam = c.req.query("to");

	let from: string;
	let to: string;
	if (fromParam === undefined && toParam === undefined) {
		({ from, to } = defaultWindow());
	} else {
		if (fromParam === undefined || toParam === undefined) {
			return apiError(
				c,
				"validation_error",
				"from and to must be provided together.",
				422,
			);
		}
		if (!isValidDateString(fromParam) || !isValidDateString(toParam)) {
			return apiError(
				c,
				"validation_error",
				"from and to must be valid dates in YYYY-MM-DD format.",
				422,
			);
		}
		if (fromParam > toParam) {
			return apiError(c, "validation_error", "from must not be after to.", 422);
		}
		from = fromParam;
		to = toParam;
	}

	const userId = c.get("userId");
	const db = c.env.DB;

	const daily = await db
		.prepare(
			`SELECT COUNT(*) AS days_logged,
				AVG(CASE WHEN sleep_hours IS NULL AND sleep_minutes IS NULL THEN NULL
					ELSE COALESCE(sleep_hours, 0) + COALESCE(sleep_minutes, 0) / 60.0 END) AS avg_sleep_hours,
				SUM(water_ml) AS total_water_ml,
				SUM(steps) AS total_steps,
				SUM(exercise_min) AS total_exercise_min,
				SUM(study_min) AS total_study_min,
				SUM(screen_hours) AS total_screen_hours,
				SUM(CASE WHEN junk_intake = 1 THEN 1 ELSE 0 END) AS junk_days
			 FROM daily_logs
			 WHERE user_id = ? AND log_date >= ? AND log_date <= ?`,
		)
		.bind(userId, from, to)
		.first<DailyAggregateRow>();

	const weightPeriod = `user_id = ? AND substr(measured_at, 1, 10) >= ? AND substr(measured_at, 1, 10) <= ?`;
	const weightAggregate = await db
		.prepare(
			`SELECT COUNT(*) AS entries,
				MIN(weight_kg) AS min_kg,
				MAX(weight_kg) AS max_kg,
				AVG(weight_kg) AS avg_kg
			 FROM weight_logs WHERE ${weightPeriod}`,
		)
		.bind(userId, from, to)
		.first<WeightAggregateRow>();

	let weightStats: {
		latest_kg: number | null;
		min_kg: number | null;
		max_kg: number | null;
		avg_kg: number | null;
		change_kg: number | null;
	};
	if ((weightAggregate?.entries ?? 0) === 0) {
		weightStats = {
			latest_kg: null,
			min_kg: null,
			max_kg: null,
			avg_kg: null,
			change_kg: null,
		};
	} else {
		const [first, latest] = await Promise.all([
			db
				.prepare(
					`SELECT weight_kg FROM weight_logs WHERE ${weightPeriod}
					 ORDER BY measured_at ASC, id ASC LIMIT 1`,
				)
				.bind(userId, from, to)
				.first<WeightEdgeRow>(),
			db
				.prepare(
					`SELECT weight_kg FROM weight_logs WHERE ${weightPeriod}
					 ORDER BY measured_at DESC, id DESC LIMIT 1`,
				)
				.bind(userId, from, to)
				.first<WeightEdgeRow>(),
		]);
		weightStats = {
			latest_kg: round2(latest?.weight_kg ?? null),
			min_kg: round2(weightAggregate?.min_kg ?? null),
			max_kg: round2(weightAggregate?.max_kg ?? null),
			avg_kg: round2(weightAggregate?.avg_kg ?? null),
			change_kg:
				first && latest
					? round2(latest.weight_kg - first.weight_kg)
					: null,
		};
	}

	return c.json({
		from,
		to,
		daily_logs: {
			days_logged: daily?.days_logged ?? 0,
			avg_sleep_hours: round2(daily?.avg_sleep_hours ?? null),
			total_water_ml: daily?.total_water_ml ?? null,
			total_steps: daily?.total_steps ?? null,
			total_exercise_min: round2(daily?.total_exercise_min ?? null),
			total_study_min: round2(daily?.total_study_min ?? null),
			total_screen_hours: round2(daily?.total_screen_hours ?? null),
			junk_days: daily?.junk_days ?? 0,
		},
		weight: weightStats,
	});
});
