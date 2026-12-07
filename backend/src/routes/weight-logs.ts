import { Hono } from "hono";
import { authMiddleware, type AuthVariables } from "../auth/middleware";
import { apiError } from "../lib/http";
import { isValidDateString, isValidIsoDateTime } from "../lib/dates";
import { recordCap, userRecordCount } from "../lib/limits";
import type { EnvBindings } from "../types";

type WeightLogsEnv = { Bindings: EnvBindings; Variables: AuthVariables };

const MAX_NOTE_LENGTH = 1_000;
const BMI_DECIMALS = 1;

const SELECT_COLUMNS = `id, weight_kg, bmi, measured_at, note, created_at`;

interface WeightLogRow {
	id: string;
	weight_kg: number;
	bmi: number | null;
	measured_at: string;
	note: string | null;
	created_at: string;
}

interface WeightLogInput {
	weight_kg?: number;
	measured_at?: string;
	note?: string | null;
}

/** Computes BMI server-side from the user's height. Returns null when the
 * height is missing or invalid — the client value is never trusted. */
async function computeBmi(
	db: D1Database,
	userId: string,
	weightKg: number,
): Promise<number | null> {
	const user = await db
		.prepare("SELECT height_cm FROM users WHERE id = ?")
		.bind(userId)
		.first<{ height_cm: number | null }>();
	const heightCm = user?.height_cm;
	if (typeof heightCm !== "number" || !Number.isFinite(heightCm) || heightCm <= 0) {
		return null;
	}
	const bmi = weightKg / (heightCm / 100) ** 2;
	const factor = 10 ** BMI_DECIMALS;
	return Math.round(bmi * factor) / factor;
}

/** Validates the provided fields of a weight log body.
 * `bmi` is intentionally not a recognized field: client values are ignored. */
function validateBody(body: Record<string, unknown>):
	| { ok: true; fields: WeightLogInput }
	| { ok: false; error: string } {
	const fields: WeightLogInput = {};
	if (Object.prototype.hasOwnProperty.call(body, "weight_kg")) {
		const v = body.weight_kg;
		if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
			return { ok: false, error: "weight_kg must be a positive number." };
		}
		fields.weight_kg = v;
	}
	if (Object.prototype.hasOwnProperty.call(body, "measured_at")) {
		const v = body.measured_at;
		if (typeof v !== "string" || !isValidIsoDateTime(v)) {
			return { ok: false, error: "measured_at must be a valid ISO-8601 date or datetime." };
		}
		fields.measured_at = v;
	}
	if (Object.prototype.hasOwnProperty.call(body, "note")) {
		const v = body.note;
		if (v !== null && (typeof v !== "string" || v.length > MAX_NOTE_LENGTH)) {
			return { ok: false, error: `note must be a string of at most ${MAX_NOTE_LENGTH} characters.` };
		}
		fields.note = v as string | null;
	}
	return { ok: true, fields };
}

async function getLogById(
	db: D1Database,
	userId: string,
	id: string,
): Promise<WeightLogRow | null> {
	return db
		.prepare(
			`SELECT ${SELECT_COLUMNS} FROM weight_logs WHERE id = ? AND user_id = ?`,
		)
		.bind(id, userId)
		.first<WeightLogRow>();
}

export const weightLogsRoutes = new Hono<WeightLogsEnv>();

weightLogsRoutes.get("/", authMiddleware, async (c) => {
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
	// Compare on the date part so ISO datetimes match day-level filters.
	if (from !== undefined) {
		conditions.push("substr(measured_at, 1, 10) >= ?");
		params.push(from);
	}
	if (to !== undefined) {
		conditions.push("substr(measured_at, 1, 10) <= ?");
		params.push(to);
	}

	const { results } = await c.env.DB.prepare(
		`SELECT ${SELECT_COLUMNS} FROM weight_logs
		 WHERE ${conditions.join(" AND ")}
		 ORDER BY measured_at ASC`,
	)
		.bind(...params)
		.all<WeightLogRow>();

	return c.json({ weight_logs: results });
});

weightLogsRoutes.post("/", authMiddleware, async (c) => {
	let body: Record<string, unknown>;
	try {
		body = (await c.req.json()) as Record<string, unknown>;
	} catch {
		return apiError(c, "validation_error", "Request body must be valid JSON.", 400);
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return apiError(c, "validation_error", "Request body must be a JSON object.", 400);
	}

	const valid = validateBody(body);
	if (!valid.ok) {
		return apiError(c, "validation_error", valid.error, 422);
	}
	if (valid.fields.weight_kg === undefined || valid.fields.measured_at === undefined) {
		return apiError(c, "validation_error", "weight_kg and measured_at are required.", 422);
	}

	const userId = c.get("userId");
	const cap = recordCap(c.env);
	if (cap === null) {
		return apiError(c, "internal_server_error", "Record limit is not configured.", 500);
	}
	if ((await userRecordCount(c.env.DB, userId)) >= cap) {
		return apiError(c, "record_cap_reached", "Record limit reached.", 429);
	}

	const bmi = await computeBmi(c.env.DB, userId, valid.fields.weight_kg);
	const id = crypto.randomUUID();
	await c.env.DB.prepare(
		`INSERT INTO weight_logs (id, user_id, weight_kg, bmi, measured_at, note)
		 VALUES (?, ?, ?, ?, ?, ?)`,
	)
		.bind(
			id,
			userId,
			valid.fields.weight_kg,
			bmi,
			valid.fields.measured_at,
			valid.fields.note ?? null,
		)
		.run();

	const row = await getLogById(c.env.DB, userId, id);
	return c.json(row, 201);
});

weightLogsRoutes.patch("/:id", authMiddleware, async (c) => {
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

	const valid = validateBody(body);
	if (!valid.ok) {
		return apiError(c, "validation_error", valid.error, 422);
	}
	const hasChanges =
		valid.fields.weight_kg !== undefined ||
		valid.fields.measured_at !== undefined ||
		Object.prototype.hasOwnProperty.call(valid.fields, "note");
	if (!hasChanges) {
		return apiError(c, "validation_error", "No updatable fields provided.", 422);
	}

	const existing = await getLogById(c.env.DB, userId, id);
	if (!existing) {
		return apiError(c, "not_found", "Record not found.", 404);
	}

	// Recompute BMI server-side whenever weight_kg changes; a client-sent
	// bmi is never accepted (it is not a recognized field).
	let bmi = existing.bmi;
	if (valid.fields.weight_kg !== undefined) {
		bmi = await computeBmi(c.env.DB, userId, valid.fields.weight_kg);
	}

	const sets: string[] = [];
	const params: unknown[] = [];
	if (valid.fields.weight_kg !== undefined) {
		sets.push("weight_kg = ?");
		params.push(valid.fields.weight_kg);
	}
	if (valid.fields.measured_at !== undefined) {
		sets.push("measured_at = ?");
		params.push(valid.fields.measured_at);
	}
	if (Object.prototype.hasOwnProperty.call(valid.fields, "note")) {
		sets.push("note = ?");
		params.push(valid.fields.note ?? null);
	}
	sets.push("bmi = ?");
	params.push(bmi);

	await c.env.DB.prepare(
		`UPDATE weight_logs SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
	)
		.bind(...params, id, userId)
		.run();

	const row = await getLogById(c.env.DB, userId, id);
	return c.json(row, 200);
});

weightLogsRoutes.delete("/:id", authMiddleware, async (c) => {
	const id = c.req.param("id");
	const result = await c.env.DB.prepare(
		"DELETE FROM weight_logs WHERE id = ? AND user_id = ?",
	)
		.bind(id, c.get("userId"))
		.run();
	if ((result.meta.changes ?? 0) === 0) {
		return apiError(c, "not_found", "Record not found.", 404);
	}
	return c.body(null, 204);
});
