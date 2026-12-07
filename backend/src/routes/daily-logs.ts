import { Hono } from "hono";
import { authMiddleware, type AuthVariables } from "../auth/middleware";
import { apiError } from "../lib/http";
import { recordCap, userRecordCount } from "../lib/limits";
import type { EnvBindings } from "../types";

type DailyLogsEnv = { Bindings: EnvBindings; Variables: AuthVariables };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates a real calendar date in YYYY-MM-DD format (rejects 2026-13-99). */
function isValidDateString(value: string): boolean {
	if (!DATE_RE.test(value)) return false;
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day
	);
}
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_NOTES_LENGTH = 10_000;
const SCORE_MIN = 1;
const SCORE_MAX = 5;

const SELECT_COLUMNS = `id, log_date, wake_time, sleep_hours, sleep_quality,
	energy_level, water_ml, exercise_min, study_min, steps, screen_hours,
	junk_intake, notes, created_at, updated_at`;

interface DailyLogRow {
	id: string;
	log_date: string;
	wake_time: string | null;
	sleep_hours: number | null;
	sleep_quality: number | null;
	energy_level: number | null;
	water_ml: number | null;
	exercise_min: number | null;
	study_min: number | null;
	steps: number | null;
	screen_hours: number | null;
	junk_intake: number | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
}

type FieldName = Exclude<keyof DailyLogRow, "id" | "created_at" | "updated_at">;

const isNum = (v: unknown): v is number =>
	typeof v === "number" && Number.isFinite(v);
const isInt = (v: unknown): v is number =>
	typeof v === "number" && Number.isInteger(v);

/** Returns an error message when the value is invalid, null when valid.
 * `null` is always accepted: it clears the column. */
const FIELD_VALIDATORS: Record<
	FieldName,
	(value: unknown) => string | null
> = {
	log_date: (v) =>
		typeof v === "string" && isValidDateString(v)
			? null
			: "log_date must be a valid date in YYYY-MM-DD format.",
	wake_time: (v) =>
		v === null || (typeof v === "string" && TIME_RE.test(v))
			? null
			: "wake_time must be a local time in HH:MM format.",
	sleep_hours: (v) =>
		v === null || (isNum(v) && v >= 0 && v <= 24)
			? null
			: "sleep_hours must be a number between 0 and 24.",
	sleep_quality: (v) =>
		v === null || (isInt(v) && v >= SCORE_MIN && v <= SCORE_MAX)
			? null
			: `sleep_quality must be an integer between ${SCORE_MIN} and ${SCORE_MAX}.`,
	energy_level: (v) =>
		v === null || (isInt(v) && v >= SCORE_MIN && v <= SCORE_MAX)
			? null
			: `energy_level must be an integer between ${SCORE_MIN} and ${SCORE_MAX}.`,
	water_ml: (v) =>
		v === null || (isInt(v) && v >= 0)
			? null
			: "water_ml must be a non-negative integer.",
	exercise_min: (v) =>
		v === null || (isNum(v) && v >= 0)
			? null
			: "exercise_min must be a non-negative number.",
	study_min: (v) =>
		v === null || (isNum(v) && v >= 0)
			? null
			: "study_min must be a non-negative number.",
	steps: (v) =>
		v === null || (isInt(v) && v >= 0)
			? null
			: "steps must be a non-negative integer.",
	screen_hours: (v) =>
		v === null || (isNum(v) && v >= 0)
			? null
			: "screen_hours must be a non-negative number.",
	junk_intake: (v) =>
		v === null || v === 0 || v === 1
			? null
			: "junk_intake must be 0 or 1.",
	notes: (v) =>
		v === null ||
		(typeof v === "string" && v.length <= MAX_NOTES_LENGTH)
			? null
			: `notes must be a string of at most ${MAX_NOTES_LENGTH} characters.`,
};

const FIELD_NAMES = Object.keys(FIELD_VALIDATORS) as FieldName[];

type ValidationResult =
	| { ok: true; fields: Partial<Record<FieldName, unknown>> }
	| { ok: false; error: string };

/** Validates the fields present in a daily log body. Only provided fields
 * are returned; callers decide which are mandatory (log_date for POST). */
function validateBody(body: Record<string, unknown>): ValidationResult {
	const fields: Partial<Record<FieldName, unknown>> = {};
	for (const name of FIELD_NAMES) {
		if (!Object.prototype.hasOwnProperty.call(body, name)) continue;
		const value = body[name];
		const error = FIELD_VALIDATORS[name](value);
		if (error) return { ok: false, error };
		fields[name] = value;
	}
	return { ok: true, fields };
}

/** Builds `col = ?` SET clauses for an UPDATE. `updated_at` is always set. */
function buildUpdate(
	fields: Partial<Record<FieldName, unknown>>,
	now: string,
): { sets: string[]; params: unknown[] } {
	const sets: string[] = [];
	const params: unknown[] = [];
	for (const name of FIELD_NAMES) {
		if (Object.prototype.hasOwnProperty.call(fields, name)) {
			sets.push(`${name} = ?`);
			params.push(fields[name] ?? null);
		}
	}
	sets.push("updated_at = ?");
	params.push(now);
	return { sets, params };
}

async function getLogById(
	db: D1Database,
	userId: string,
	id: string,
): Promise<DailyLogRow | null> {
	return db
		.prepare(
			`SELECT ${SELECT_COLUMNS} FROM daily_logs WHERE id = ? AND user_id = ?`,
		)
		.bind(id, userId)
		.first<DailyLogRow>();
}

export const dailyLogsRoutes = new Hono<DailyLogsEnv>();

dailyLogsRoutes.get("/", authMiddleware, async (c) => {
	const from = c.req.query("from");
	const to = c.req.query("to");
	if (from !== undefined && !isValidDateString(from)) {
		return apiError(c, "validation_error", "from must be a valid date in YYYY-MM-DD format.", 422);
	}
	if (to !== undefined && !isValidDateString(to)) {
		return apiError(c, "validation_error", "to must be a valid date in YYYY-MM-DD format.", 422);
	}

	const conditions = ["user_id = ?"];
	const params: unknown[] = [c.get("userId")];
	if (from !== undefined) {
		conditions.push("log_date >= ?");
		params.push(from);
	}
	if (to !== undefined) {
		conditions.push("log_date <= ?");
		params.push(to);
	}

	const { results } = await c.env.DB.prepare(
		`SELECT ${SELECT_COLUMNS} FROM daily_logs
		 WHERE ${conditions.join(" AND ")}
		 ORDER BY log_date ASC`,
	)
		.bind(...params)
		.all<DailyLogRow>();

	return c.json({ daily_logs: results });
});

dailyLogsRoutes.post("/", authMiddleware, async (c) => {
	let body: Record<string, unknown>;
	try {
		body = (await c.req.json()) as Record<string, unknown>;
	} catch {
		return apiError(c, "validation_error", "Request body must be valid JSON.", 400);
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return apiError(c, "validation_error", "Request body must be a JSON object.", 400);
	}

	// POST bodies are validated like PATCH (only provided fields are set),
	// but log_date is mandatory: it is the upsert key.
	const valid = validateBody(body);
	if (!valid.ok) {
		return apiError(c, "validation_error", valid.error, 422);
	}
	if (!Object.prototype.hasOwnProperty.call(valid.fields, "log_date")) {
		return apiError(c, "validation_error", "log_date is required.", 422);
	}
	const userId = c.get("userId");
	const now = new Date().toISOString();
	const logDate = valid.fields.log_date as string;

	const existing = await c.env.DB.prepare(
		"SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?",
	)
		.bind(userId, logDate)
		.first<{ id: string }>();

	if (existing) {
		// Upsert: updating an existing (user_id, log_date) is never cap-blocked.
		const { sets, params } = buildUpdate(valid.fields, now);
		await c.env.DB.prepare(
			`UPDATE daily_logs SET ${sets.join(", ")} WHERE id = ?`,
		)
			.bind(...params, existing.id)
			.run();
		const row = await getLogById(c.env.DB, userId, existing.id);
		return c.json(row, 200);
	}

	// New record: enforce the global per-user record cap.
	const cap = recordCap(c.env);
	if (cap === null) {
		return apiError(c, "internal_server_error", "Record limit is not configured.", 500);
	}
	if ((await userRecordCount(c.env.DB, userId)) >= cap) {
		return apiError(c, "record_cap_reached", "Record limit reached.", 429);
	}

	const id = crypto.randomUUID();
	const f = valid.fields;
	await c.env.DB.prepare(
		`INSERT INTO daily_logs (
			id, user_id, log_date, wake_time, sleep_hours, sleep_quality,
			energy_level, water_ml, exercise_min, study_min, steps,
			screen_hours, junk_intake, notes, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
	)
		.bind(
			id,
			userId,
			logDate,
			f.wake_time ?? null,
			f.sleep_hours ?? null,
			f.sleep_quality ?? null,
			f.energy_level ?? null,
			f.water_ml ?? null,
			f.exercise_min ?? null,
			f.study_min ?? null,
			f.steps ?? null,
			f.screen_hours ?? null,
			f.junk_intake ?? 0,
			f.notes ?? null,
			now,
			now,
		)
		.run();

	const row = await getLogById(c.env.DB, userId, id);
	return c.json(row, 201);
});

dailyLogsRoutes.patch("/:id", authMiddleware, async (c) => {
	const id = c.req.param("id");
	const userId = c.get("userId");

	let body: Record<string, unknown>;
	try {
		body = (await c.req.json()) as Record<string, unknown>;
	} catch {
		return apiError(c, "validation_error", "Request body must be valid JSON.", 400);
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return apiError(c, "validation_error", "Request body must be a JSON object.", 400);
	}
	if (Object.prototype.hasOwnProperty.call(body, "log_date")) {
		return apiError(
			c,
			"validation_error",
			"log_date cannot be changed; delete the record and create a new one.",
			422,
		);
	}

	const valid = validateBody(body);
	if (!valid.ok) {
		return apiError(c, "validation_error", valid.error, 422);
	}
	const updatable = FIELD_NAMES.filter(
		(name) => name !== "log_date" && Object.prototype.hasOwnProperty.call(valid.fields, name),
	);
	if (updatable.length === 0) {
		return apiError(c, "validation_error", "No updatable fields provided.", 422);
	}

	const existing = await getLogById(c.env.DB, userId, id);
	if (!existing) {
		return apiError(c, "not_found", "Record not found.", 404);
	}

	const now = new Date().toISOString();
	const { sets, params } = buildUpdate(valid.fields, now);
	await c.env.DB.prepare(
		`UPDATE daily_logs SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
	)
		.bind(...params, id, userId)
		.run();

	const row = await getLogById(c.env.DB, userId, id);
	return c.json(row, 200);
});

dailyLogsRoutes.delete("/:id", authMiddleware, async (c) => {
	const id = c.req.param("id");
	const result = await c.env.DB.prepare(
		"DELETE FROM daily_logs WHERE id = ? AND user_id = ?",
	)
		.bind(id, c.get("userId"))
		.run();
	if ((result.meta.changes ?? 0) === 0) {
		return apiError(c, "not_found", "Record not found.", 404);
	}
	return c.body(null, 204);
});
