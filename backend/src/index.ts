import { Hono } from "hono";
import type { EnvBindings } from "./types";
import { authRoutes } from "./routes/auth";
import { dailyLogsRoutes } from "./routes/daily-logs";
import { weightLogsRoutes } from "./routes/weight-logs";
import { statsRoutes } from "./routes/stats";
import { exportRoutes, importRoutes } from "./routes/transfer";

/**
 * Kora API worker entry point.
 * Wires the Hono application with routes and a base error handler.
 */
const app = new Hono<{ Bindings: EnvBindings }>();

app.get("/api/health", (c) => {
	return c.json({ status: "ok", service: "kora-api" }, 200);
});

app.route("/api/auth", authRoutes);
app.route("/api/daily-logs", dailyLogsRoutes);
app.route("/api/weight-logs", weightLogsRoutes);
app.route("/api/stats", statsRoutes);
app.route("/api/export", exportRoutes);
app.route("/api/import", importRoutes);

// Base error handler: returns JSON and hides internal error details.
app.onError((err, c) => {
	console.error("Unhandled error:", err);
	return c.json(
		{ error: "internal_server_error", message: "An unexpected error occurred." },
		500,
	);
});

export default app;
