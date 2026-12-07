const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates a real calendar date in YYYY-MM-DD format (rejects 2026-13-99). */
export function isValidDateString(value: string): boolean {
	if (!DATE_RE.test(value)) return false;
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day
	);
}

/**
 * Validates an ISO-8601 date or datetime string. Accepts `YYYY-MM-DD` and
 * `YYYY-MM-DDTHH:MM[:SS[.sss]][Z|±HH:MM]`; rejects malformed values.
 */
export function isValidIsoDateTime(value: string): boolean {
	if (typeof value !== "string" || value.length < 10) return false;
	if (!isValidDateString(value.slice(0, 10))) return false;
	if (value.length === 10) return true;
	return !Number.isNaN(Date.parse(value));
}
