import { Hono } from "hono";
import type { EnvBindings } from "./types";

/**
 * Kora API worker entry point.
 * Wires the Hono application with a health route and a base error handler.
 */
const app = new Hono<{ Bindings: EnvBindings }>();

app.get("/api/health", (c) => {
	return c.json({ status: "ok", service: "kora-api" }, 200);
});

// Base error handler: returns JSON and hides internal error details.
app.onError((err, c) => {
	console.error("Unhandled error:", err);
	return c.json(
		{ error: "internal_server_error", message: "An unexpected error occurred." },
		500,
	);
});

export default app;
