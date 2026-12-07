import { Hono } from "hono";
import { authMiddleware, type AuthVariables } from "../auth/middleware";
import { apiError } from "../lib/http";
import { isValidIsoDateTime } from "../lib/dates";
import { parsePositiveInt, recordCap, userRecordCount } from "../lib/limits";
import { parseCsv, toCsv } from "../lib/csv";
import { FIELD_VALIDATORS, type FieldName } from "./daily-logs";
import type { EnvBindings } from "../types";

type TransferEnv = { Bindings: EnvBindings; Variables: AuthVariables };

const DAILY_LOG_COLUMNS = [
	"log_date",
	"wake_time",
	"sleep_hours",
	"sleep_minutes",
	"sleep_quality",
	"energy_level",
	"water_ml",
	"exercise_min",
	"study_min",
	"steps",
	"screen_hours",
	"junk_intake",
	"notes",
] as const;

const WEIGHT_LOG_COLUMNS = ["measured_at", "weight_kg", "note"] as const;

const DAILY_LOG_SELECT = `id, log_date, wake_time, sleep_hours, sleep_minutes, sleep_quality,
	energy_level, water_ml, exercise_min, study_min, steps, screen_hours,
	junk_intake, notes, created_at, updated_at`;

interface DailyLogExportRow extends Record<string, unknown> {
	id: string;
	log_date: string;
}

interface WeightLogExportRow extends Record<string, unknown> {
	id: string;
	weight_kg: number;
	measured_at: string;
	note: string | null;
}

function csvResponse(filename: string, csv: string): Response {
	return new Response(csv, {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="${filename}"`,
		},
	});
}

function templateResponse(module: string, header: readonly string[]): Response {
	return csvResponse(`kora-${module}-template.csv`, toCsv([header]));
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export const exportRoutes = new Hono<TransferEnv>();

exportRoutes.get("/", authMiddleware, async (c) => {
	const format = c.req.query("format") ?? "json";
	const module = c.req.query("module") ?? "all";
	const userId = c.get("userId");
	const db = c.env.DB;

	if (format === "json") {
		const [user, dailyLogs, weightLogs] = await Promise.all([
			db
				.prepare(
					`SELECT id, email, height_cm, birth_date, preferred_lang, created_at
					 FROM users WHERE id = ?`,
				)
				.bind(userId)
				.first(),
			db
				.prepare(`SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date ASC`)
				.bind(userId)
				.all(),
			db
				.prepare(
					`SELECT * FROM weight_logs WHERE user_id = ? ORDER BY measured_at ASC`,
				)
				.bind(userId)
				.all(),
		]);
		return c.json({
			user,
			daily_logs: dailyLogs.results,
			weight_logs: weightLogs.results,
		});
	}

	if (format !== "csv") {
		return apiError(c, "validation_error", "format must be json or csv.", 422);
	}
	if (!["all", "daily_logs", "weight_logs"].includes(module)) {
		return apiError(
			c,
			"validation_error",
			"module must be all, daily_logs or weight_logs.",
			422,
		);
	}

	const sections: {
		name: string;
		header: readonly string[];
		rows: (string | number | null)[][];
	}[] = [];

	if (module === "all" || module === "daily_logs") {
		const { results } = await db
			.prepare(
				`SELECT ${DAILY_LOG_SELECT} FROM daily_logs
				 WHERE user_id = ? ORDER BY log_date ASC`,
			)
			.bind(userId)
			.all<DailyLogExportRow>();
		sections.push({
			name: "daily_logs",
			header: DAILY_LOG_COLUMNS,
			rows: results.map((r) =>
				DAILY_LOG_COLUMNS.map((col) =>
					(r as unknown as Record<string, unknown>)[col] as
						| string
						| number
						| null,
				),
			),
		});
	}

	if (module === "all" || module === "weight_logs") {
		const { results } = await db
			.prepare(
				`SELECT id, weight_kg, measured_at, note FROM weight_logs
				 WHERE user_id = ? ORDER BY measured_at ASC`,
			)
			.bind(userId)
			.all<WeightLogExportRow>();
		sections.push({
			name: "weight_logs",
			header: WEIGHT_LOG_COLUMNS,
			// bmi is intentionally excluded: it is always derived, never exported.
			rows: results.map((r) => [r.measured_at, r.weight_kg, r.note]),
		});
	}

	const date = new Date().toISOString().slice(0, 10);
	if (module !== "all") {
		const section = sections[0];
		return csvResponse(
			`kora-${module}-${date}.csv`,
			toCsv([section.header, ...section.rows]),
		);
	}

	// module=all: one CSV per module, separated by a comment marker line so
	// each section stays parseable on its own.
	const parts = sections.map(
		(s) => `# module=${s.name}\n${toCsv([s.header, ...s.rows])}`,
	);
	return csvResponse(`kora-export-${date}.csv`, parts.join("\n"));
});

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

export const importRoutes = new Hono<TransferEnv>();

interface ImportError {
	row: number;
	message: string;
}

interface ImportResult {
	module: string;
	imported: number;
	skipped: number;
	errors: ImportError[];
}

const MAX_NOTE_LENGTH = 1_000;

function parseWeightKg(raw: string): number | null {
	if (raw.trim() === "") return null;
	const n = Number(raw);
	return Number.isFinite(n) ? n : null;
}

/** Validates a daily_logs CSV row. Empty cells map to null (column cleared). */
function validateDailyRow(
	header: readonly string[],
	cells: string[],
): { ok: true; fields: Partial<Record<FieldName, unknown>> } | { ok: false; error: string } {
	const fields: Partial<Record<FieldName, unknown>> = {};
	for (let i = 0; i < header.length; i++) {
		const name = header[i] as FieldName;
		const raw = cells[i] ?? "";
		// Empty cells map to null; numeric columns are coerced before validation.
		// junk_intake is a NOT NULL flag: an empty cell means 0, not null.
		const value =
			name === "junk_intake" && raw.trim() === ""
				? 0
				: coerceDailyValue(name, raw.trim() === "" ? null : raw);
		const error = FIELD_VALIDATORS[name](value);
		if (error) return { ok: false, error };
		fields[name] = value;
	}
	return { ok: true, fields };
}

function coerceDailyValue(name: FieldName, value: unknown): unknown {
	if (value === null) return null;
	const numeric: FieldName[] = [
		"sleep_hours",
		"sleep_minutes",
		"sleep_quality",
		"energy_level",
		"water_ml",
		"exercise_min",
		"study_min",
		"steps",
		"screen_hours",
		"junk_intake",
	];
	if (numeric.includes(name) && typeof value === "string") {
		const n = Number(value);
		return Number.isFinite(n) ? n : value;
	}
	return value;
}

function validateWeightRow(
	header: readonly string[],
	cells: string[],
):
	| { ok: true; measured_at: string; weight_kg: number; note: string | null }
	| { ok: false; error: string } {
	const get = (col: string): string => {
		const idx = header.indexOf(col);
		return idx === -1 ? "" : (cells[idx] ?? "").trim();
	};
	const measuredAt = get("measured_at");
	const weightRaw = get("weight_kg");
	const noteRaw = get("note");

	if (!isValidIsoDateTime(measuredAt)) {
		return { ok: false, error: "measured_at must be a valid ISO-8601 date or datetime." };
	}
	const weightKg = parseWeightKg(weightRaw);
	if (weightKg === null || weightKg <= 0) {
		return { ok: false, error: "weight_kg must be a positive number." };
	}
	const note = noteRaw === "" ? null : noteRaw;
	if (note !== null && note.length > MAX_NOTE_LENGTH) {
		return { ok: false, error: `note must be at most ${MAX_NOTE_LENGTH} characters.` };
	}
	return { ok: true, measured_at: measuredAt, weight_kg: weightKg, note };
}

async function importDailyLogs(
	db: D1Database,
	userId: string,
	rows: string[][],
	cap: number,
): Promise<ImportResult> {
	const result: ImportResult = {
		module: "daily_logs",
		imported: 0,
		skipped: 0,
		errors: [],
	};
	let recordCount = await userRecordCount(db, userId);
	const now = new Date().toISOString();

	for (let i = 1; i < rows.length; i++) {
		const rowNumber = i + 1; // header is row 1
		const validated = validateDailyRow(DAILY_LOG_COLUMNS, rows[i]);
		if (!validated.ok) {
			result.errors.push({ row: rowNumber, message: validated.error });
			continue;
		}
		const fields = validated.fields;
		const logDate = fields.log_date;
		if (typeof logDate !== "string") {
			result.errors.push({ row: rowNumber, message: "log_date is required." });
			continue;
		}

		const existing = await db
			.prepare("SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?")
			.bind(userId, logDate)
			.first<{ id: string }>();

		if (existing) {
			// Upsert: never blocked by the record cap.
			const sets: string[] = [];
			const params: unknown[] = [];
			for (const name of DAILY_LOG_COLUMNS) {
				if (Object.prototype.hasOwnProperty.call(fields, name)) {
					sets.push(`${name} = ?`);
					params.push(fields[name] ?? null);
				}
			}
			sets.push("updated_at = ?");
			params.push(now);
			await db
				.prepare(`UPDATE daily_logs SET ${sets.join(", ")} WHERE id = ?`)
				.bind(...params, existing.id)
				.run();
			result.imported++;
			continue;
		}

		if (recordCount >= cap) {
			result.errors.push({ row: rowNumber, message: "record_cap_reached" });
			continue;
		}

		const id = crypto.randomUUID();
		const f = fields;
		await db
			.prepare(
				`INSERT INTO daily_logs (
					id, user_id, log_date, wake_time, sleep_hours, sleep_minutes, sleep_quality,
					energy_level, water_ml, exercise_min, study_min, steps,
					screen_hours, junk_intake, notes, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				id,
				userId,
				logDate,
				f.wake_time ?? null,
				f.sleep_hours ?? null,
				f.sleep_minutes ?? null,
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
		recordCount++;
		result.imported++;
	}
	return result;
}

async function importWeightLogs(
	db: D1Database,
	userId: string,
	heightCm: number | null,
	rows: string[][],
	cap: number,
): Promise<ImportResult> {
	const result: ImportResult = {
		module: "weight_logs",
		imported: 0,
		skipped: 0,
		errors: [],
	};
	let recordCount = await userRecordCount(db, userId);

	for (let i = 1; i < rows.length; i++) {
		const rowNumber = i + 1;
		const validated = validateWeightRow(WEIGHT_LOG_COLUMNS, rows[i]);
		if (!validated.ok) {
			result.errors.push({ row: rowNumber, message: validated.error });
			continue;
		}
		const { measured_at, weight_kg, note } = validated;

		// Exact natural duplicate: same measured_at + weight_kg.
		const duplicate = await db
			.prepare(
				`SELECT id FROM weight_logs
				 WHERE user_id = ? AND measured_at = ? AND weight_kg = ?`,
			)
			.bind(userId, measured_at, weight_kg)
			.first<{ id: string }>();
		if (duplicate) {
			result.skipped++;
			continue;
		}

		if (recordCount >= cap) {
			result.errors.push({ row: rowNumber, message: "record_cap_reached" });
			continue;
		}

		const bmi =
			heightCm !== null && heightCm > 0
				? Math.round((weight_kg / (heightCm / 100) ** 2) * 10) / 10
				: null;
		await db
			.prepare(
				`INSERT INTO weight_logs (id, user_id, weight_kg, bmi, measured_at, note)
				 VALUES (?, ?, ?, ?, ?, ?)`,
			)
			.bind(crypto.randomUUID(), userId, weight_kg, bmi, measured_at, note)
			.run();
		recordCount++;
		result.imported++;
	}
	return result;
}

importRoutes.post("/csv", authMiddleware, async (c) => {
	const module = c.req.query("module");
	if (module !== "daily_logs" && module !== "weight_logs") {
		return apiError(
			c,
			"validation_error",
			"module must be daily_logs or weight_logs.",
			422,
		);
	}

	const maxImportKb = parsePositiveInt(c.env.MAX_IMPORT_SIZE_KB);
	if (maxImportKb === null) {
		return apiError(c, "internal_server_error", "Import size limit is not configured.", 500);
	}
	const cap = recordCap(c.env);
	if (cap === null) {
		return apiError(c, "internal_server_error", "Record limit is not configured.", 500);
	}

	const text = await c.req.text();
	const sizeKb = new TextEncoder().encode(text).length / 1024;
	if (sizeKb > maxImportKb) {
		return apiError(c, "payload_too_large", "Import file exceeds the size limit.", 413);
	}

	const rows = parseCsv(text);
	if (rows.length === 0) {
		return c.json({ module, imported: 0, skipped: 0, errors: [] });
	}

	const expectedHeader =
		module === "daily_logs" ? DAILY_LOG_COLUMNS : WEIGHT_LOG_COLUMNS;
	const header = rows[0].map((h) => h.trim());
	const headerOk =
		header.length === expectedHeader.length &&
		expectedHeader.every((col, i) => header[i] === col);
	if (!headerOk) {
		return apiError(
			c,
			"validation_error",
			`CSV header must be: ${expectedHeader.join(",")}`,
			422,
		);
	}

	const userId = c.get("userId");
	const result =
		module === "daily_logs"
			? await importDailyLogs(c.env.DB, userId, rows, cap)
			: await importWeightLogs(
					c.env.DB,
					userId,
					await getUserHeight(c.env.DB, userId),
					rows,
					cap,
				);
	return c.json(result);
});

async function getUserHeight(db: D1Database, userId: string): Promise<number | null> {
	const user = await db
		.prepare("SELECT height_cm FROM users WHERE id = ?")
		.bind(userId)
		.first<{ height_cm: number | null }>();
	const h = user?.height_cm;
	return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : null;
}

importRoutes.get("/template", authMiddleware, async (c) => {
	const module = c.req.query("module");
	if (module === "daily_logs") {
		return templateResponse("daily_logs", DAILY_LOG_COLUMNS);
	}
	if (module === "weight_logs") {
		return templateResponse("weight_logs", WEIGHT_LOG_COLUMNS);
	}
	return apiError(
		c,
		"validation_error",
		"module must be daily_logs or weight_logs.",
		422,
	);
});
