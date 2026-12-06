import { createMiddleware } from "hono/factory";
import { verifyJwt } from "./jwt";
import type { EnvBindings } from "../types";

/** Hono context variables populated by the auth middleware. */
export interface AuthVariables {
	/** Authenticated user id, taken exclusively from the verified JWT. */
	userId: string;
	/** Authenticated user email, informational only. */
	userEmail?: string;
}

type AuthEnv = { Bindings: EnvBindings; Variables: AuthVariables };

/**
 * Requires `Authorization: Bearer <jwt>` and injects the authenticated
 * `userId` into the Hono context. The user id is never read from the
 * request body or query string (AGENTS.md tenant isolation rule).
 */
export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
	const header = c.req.header("Authorization");
	const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
	if (!token) {
		return c.json({ error: "unauthorized", message: "Missing bearer token." }, 401);
	}
	if (!c.env.JWT_SECRET) {
		return c.json(
			{ error: "internal_server_error", message: "Authentication is not configured." },
			500,
		);
	}
	const claims = await verifyJwt(token, c.env.JWT_SECRET);
	if (!claims) {
		return c.json({ error: "unauthorized", message: "Invalid or expired token." }, 401);
	}
	c.set("userId", claims.sub);
	if (claims.email) c.set("userEmail", claims.email);
	await next();
});
