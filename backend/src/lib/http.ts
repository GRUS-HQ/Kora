import type { Context } from "hono";

/** Standard API error envelope: { error, message }. */
export function apiError(
	c: Context,
	error: string,
	message: string,
	status: 400 | 401 | 404 | 409 | 413 | 422 | 429 | 500,
): Response {
	return c.json({ error, message }, status);
}
