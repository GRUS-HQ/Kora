import { env, SELF } from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "../src/auth/password";
import { signJwt, verifyJwt } from "../src/auth/jwt";
import initSql from "../migrations/0001_init.sql?raw";
import alphaSql from "../migrations/0002_alpha_schema.sql?raw";

// D1 exec() rejects SQL files that contain comment lines.
const stripSqlComments = (sql: string): string =>
	sql
		.split("\n")
		.filter((line) => !line.trimStart().startsWith("--"))
		.join("\n");

// Applies a migration file statement by statement: D1 exec() in the test
// pool rejects multi-statement batches and comment lines.
async function applyMigration(sql: string): Promise<void> {
	const statements = stripSqlComments(sql)
		.split(";")
		.map((s) => s.trim())
		.filter((s) => s.length > 0);
	for (const statement of statements) {
		await env.DB.prepare(statement).run();
	}
}

beforeAll(async () => {
	await applyMigration(initSql);
	await applyMigration(alphaSql);
});

const TEST_SECRET = "test-jwt-secret";
const API = "https://example.com";

function uniqueEmail(): string {
	return `user-${crypto.randomUUID()}@example.com`;
}

describe("password hashing (PBKDF2-SHA256)", () => {
	it("verifies a correct password", async () => {
		const stored = await hashPassword("correct horse battery");
		expect(await verifyPassword("correct horse battery", stored)).toBe(true);
	});

	it("rejects a wrong password", async () => {
		const stored = await hashPassword("correct horse battery");
		expect(await verifyPassword("wrong password", stored)).toBe(false);
	});

	it("produces different salts for the same password", async () => {
		const a = await hashPassword("same-password");
		const b = await hashPassword("same-password");
		expect(a).not.toBe(b);
	});

	it("rejects malformed stored hashes", async () => {
		expect(await verifyPassword("x", "not-a-hash")).toBe(false);
		expect(await verifyPassword("x", "pbkdf2-sha256$abc$$")).toBe(false);
	});
});

describe("JWT HS256", () => {
	it("signs and verifies claims", async () => {
		const token = await signJwt({ sub: "user-1", email: "a@b.c" }, TEST_SECRET);
		const claims = await verifyJwt(token, TEST_SECRET);
		expect(claims?.sub).toBe("user-1");
		expect(claims?.email).toBe("a@b.c");
		expect(claims?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
	});

	it("rejects a token signed with a different secret", async () => {
		const token = await signJwt({ sub: "user-1" }, TEST_SECRET);
		expect(await verifyJwt(token, "other-secret")).toBeNull();
	});

	it("rejects an expired token", async () => {
		const token = await signJwt({ sub: "user-1" }, TEST_SECRET, -10);
		expect(await verifyJwt(token, TEST_SECRET)).toBeNull();
	});

	it("rejects a tampered token", async () => {
		const token = await signJwt({ sub: "user-1" }, TEST_SECRET);
		const tampered = `${token.slice(0, -2)}xx`;
		expect(await verifyJwt(tampered, TEST_SECRET)).toBeNull();
	});

	it("rejects malformed tokens", async () => {
		expect(await verifyJwt("a.b", TEST_SECRET)).toBeNull();
		expect(await verifyJwt("a.b.c.d", TEST_SECRET)).toBeNull();
	});
});

describe("auth routes", () => {
	it("registers a user and rejects duplicates", async () => {
		const email = uniqueEmail();
		const res = await SELF.fetch(`${API}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password: "long-enough-password" }),
		});
		expect(res.status).toBe(201);
		const created = (await res.json()) as { id: string; email: string };
		expect(created.email).toBe(email);
		expect(typeof created.id).toBe("string");

		const dup = await SELF.fetch(`${API}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password: "long-enough-password" }),
		});
		expect(dup.status).toBe(409);
		expect(((await dup.json()) as { error: string }).error).toBe("email_taken");
	});

	it("rejects invalid registration payloads", async () => {
		const res = await SELF.fetch(`${API}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email: "not-an-email", password: "short" }),
		});
		expect(res.status).toBe(400);
	});

	it("logs in and returns a usable token; logout requires it", async () => {
		const email = uniqueEmail();
		await SELF.fetch(`${API}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password: "long-enough-password" }),
		});

		const badLogin = await SELF.fetch(`${API}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password: "wrong-password" }),
		});
		expect(badLogin.status).toBe(401);
		expect(((await badLogin.json()) as { error: string }).error).toBe(
			"invalid_credentials",
		);

		const login = await SELF.fetch(`${API}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password: "long-enough-password" }),
		});
		expect(login.status).toBe(200);
		const { token } = (await login.json()) as { token: string };
		expect(typeof token).toBe("string");

		const noAuth = await SELF.fetch(`${API}/api/auth/logout`, { method: "POST" });
		expect(noAuth.status).toBe(401);

		const logout = await SELF.fetch(`${API}/api/auth/logout`, {
			method: "POST",
			headers: { Authorization: `Bearer ${token}` },
		});
		expect(logout.status).toBe(204);

		const badToken = await SELF.fetch(`${API}/api/auth/logout`, {
			method: "POST",
			headers: { Authorization: "Bearer invalid.token.here" },
		});
		expect(badToken.status).toBe(401);
	});
});
