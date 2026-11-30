/**
 * Environment bindings available to the Kora API worker.
 * Values are defined in wrangler.jsonc (vars and the D1 binding);
 * secrets such as JWT_SECRET are provided at runtime and never committed.
 */
export interface EnvBindings {
	/** Cloudflare D1 database binding. */
	DB: D1Database;
	/** Maximum number of registered users allowed (Zero-Cost guardrail). */
	MAX_USERS: string;
	/** Maximum number of records stored per user (Zero-Cost guardrail). */
	MAX_RECORDS_PER_USER: string;
	/** Maximum size in KB accepted for a single import (Zero-Cost guardrail). */
	MAX_IMPORT_SIZE_KB: string;
	/** Secret used to sign JWT tokens. */
	JWT_SECRET?: string;
	/** JWT lifetime in seconds (defaults to 7 days). */
	JWT_EXPIRES_IN_SECONDS?: string;
}
