import { env, SELF } from "cloudflare:test";
import initSql from "../migrations/0001_init.sql?raw";
import alphaSql from "../migrations/0002_alpha_schema.sql?raw";
import sleepMinutesSql from "../migrations/0003_sleep_minutes.sql?raw";

const API = "https://example.com";

// D1 exec() in the test pool rejects multi-statement batches and comment
// lines, so migrations are applied statement by statement.
const stripSqlComments = (sql: string): string =>
	sql
		.split("\n")
		.filter((line) => !line.trimStart().startsWith("--"))
		.join("\n");

export async function applyMigrations(): Promise<void> {
	for (const sql of [initSql, alphaSql, sleepMinutesSql]) {
		const statements = stripSqlComments(sql)
			.split(";")
			.map((s) => s.trim())
			.filter((s) => s.length > 0);
		for (const statement of statements) {
			await env.DB.prepare(statement).run();
		}
	}
}

export function uniqueEmail(): string {
	return `user-${crypto.randomUUID()}@example.com`;
}

export async function registerUser(
	email: string,
	password = "long-enough-password",
	extras: Record<string, unknown> = {},
): Promise<{ id: string; email: string }> {
	const res = await SELF.fetch(`${API}/api/auth/register`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email, password, ...extras }),
	});
	if (res.status !== 201) {
		throw new Error(`register failed: ${res.status} ${await res.text()}`);
	}
	return (await res.json()) as { id: string; email: string };
}

export async function loginUser(
	email: string,
	password = "long-enough-password",
): Promise<string> {
	const res = await SELF.fetch(`${API}/api/auth/login`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email, password }),
	});
	if (res.status !== 200) {
		throw new Error(`login failed: ${res.status} ${await res.text()}`);
	}
	return ((await res.json()) as { token: string }).token;
}

export async function registerAndLogin(
	extras: Record<string, unknown> = {},
): Promise<{
	id: string;
	email: string;
	token: string;
}> {
	const email = uniqueEmail();
	const user = await registerUser(email, "long-enough-password", extras);
	const token = await loginUser(email);
	return { ...user, token };
}

export function authHeaders(token: string): Record<string, string> {
	return { Authorization: `Bearer ${token}` };
}
