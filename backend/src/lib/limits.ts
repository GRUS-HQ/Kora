import type { EnvBindings } from "../types";

/** Parses a positive integer env var. Returns null when missing/invalid —
 * guardrails must never silently fall back to "unlimited" (ALPHA.md). */
export function parsePositiveInt(value: string | undefined): number | null {
	if (value === undefined) return null;
	const n = Number(value);
	return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Counts the user's records across all tables active in the alpha
 * (daily_logs + weight_logs). Used for the global MAX_RECORDS_PER_USER
 * guardrail.
 */
export async function userRecordCount(
	db: D1Database,
	userId: string,
): Promise<number> {
	const row = await db
		.prepare(
			`SELECT
				(SELECT COUNT(*) FROM daily_logs WHERE user_id = ?) +
				(SELECT COUNT(*) FROM weight_logs WHERE user_id = ?) AS total`,
		)
		.bind(userId, userId)
		.first<{ total: number }>();
	return row?.total ?? 0;
}

/**
 * Returns the configured MAX_RECORDS_PER_USER limit, or null when the
 * guardrail is misconfigured (callers must treat that as a server error).
 */
export function recordCap(env: EnvBindings): number | null {
	return parsePositiveInt(env.MAX_RECORDS_PER_USER);
}
