import { SELF } from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import { applyMigrations, authHeaders, registerAndLogin } from "./helpers";

beforeAll(applyMigrations);

const API = "https://example.com";
const EXPORT_URL = `${API}/api/export`;
const IMPORT_URL = `${API}/api/import`;

const DAILY_HEADER =
	"log_date,wake_time,sleep_hours,sleep_minutes,sleep_quality,energy_level,water_ml,exercise_min,study_min,steps,screen_hours,junk_intake,notes";
const WEIGHT_HEADER = "measured_at,weight_kg,note";

function getExport(token: string, query: string) {
	return SELF.fetch(`${EXPORT_URL}?${query}`, { headers: authHeaders(token) });
}

function postImport(token: string, module: string, csv: string) {
	return SELF.fetch(`${IMPORT_URL}/csv?module=${module}`, {
		method: "POST",
		headers: { "Content-Type": "text/csv", ...authHeaders(token) },
		body: csv,
	});
}

function getTemplate(token: string, module: string) {
	return SELF.fetch(`${IMPORT_URL}/template?module=${module}`, {
		headers: authHeaders(token),
	});
}

async function seedUser(token: string) {
	await SELF.fetch(`${API}/api/daily-logs`, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...authHeaders(token) },
		body: JSON.stringify({
			log_date: "2026-11-01",
			sleep_hours: 7,
			water_ml: 1500,
			junk_intake: 1,
		}),
	});
	await SELF.fetch(`${API}/api/weight-logs`, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...authHeaders(token) },
		body: JSON.stringify({ weight_kg: 80, measured_at: "2026-11-01" }),
	});
}

describe("export", () => {
	it("exports a JSON backup without sensitive fields", async () => {
		const { token, email } = await registerAndLogin();
		await seedUser(token);

		const res = await getExport(token, "format=json");
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			user: Record<string, unknown>;
			daily_logs: Record<string, unknown>[];
			weight_logs: Record<string, unknown>[];
		};
		expect(body.user.email).toBe(email);
		expect(body.user.password_hash).toBeUndefined();
		expect(body.daily_logs).toHaveLength(1);
		expect(body.weight_logs).toHaveLength(1);
	});

	it("exports daily_logs as CSV with the documented columns", async () => {
		const { token } = await registerAndLogin();
		await seedUser(token);

		const res = await getExport(token, "format=csv&module=daily_logs");
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toContain("text/csv");
		expect(res.headers.get("Content-Disposition")).toContain("attachment");
		const text = await res.text();
		const [header, row] = text.trim().split("\n");
		expect(header).toBe(DAILY_HEADER);
		expect(row).toContain("2026-11-01");
		expect(row).toContain("1500");
	});

	it("exports weight_logs as CSV without the derived bmi column", async () => {
		const { token } = await registerAndLogin({ height_cm: 180 });
		await seedUser(token);

		const res = await getExport(token, "format=csv&module=weight_logs");
		expect(res.status).toBe(200);
		const text = await res.text();
		const [header, row] = text.trim().split("\n");
		expect(header).toBe(WEIGHT_HEADER);
		expect(header).not.toContain("bmi");
		expect(row).toContain("80");
	});

	it("exports module=all as sectioned CSV", async () => {
		const { token } = await registerAndLogin();
		await seedUser(token);
		const res = await getExport(token, "format=csv&module=all");
		expect(res.status).toBe(200);
		const text = await res.text();
		expect(text).toContain("# module=daily_logs");
		expect(text).toContain("# module=weight_logs");
	});

	it("rejects invalid export params", async () => {
		const { token } = await registerAndLogin();
		expect((await getExport(token, "format=xml")).status).toBe(422);
		expect((await getExport(token, "format=csv&module=bogus")).status).toBe(422);
	});
});

describe("import templates", () => {
	it("serves downloadable CSV templates per module", async () => {
		const { token } = await registerAndLogin();
		const daily = await getTemplate(token, "daily_logs");
		expect(daily.status).toBe(200);
		expect(await daily.text()).toContain(DAILY_HEADER);

		const weight = await getTemplate(token, "weight_logs");
		expect(weight.status).toBe(200);
		expect(await weight.text()).toContain(WEIGHT_HEADER);

		expect((await getTemplate(token, "bogus")).status).toBe(422);
	});
});

describe("csv import", () => {
	it("imports daily_logs with per-row errors (partial import)", async () => {
		const { token } = await registerAndLogin();
		const csv = [
			DAILY_HEADER,
			"2026-10-01,07:00,7.5,,,,2000,30,60,8000,3,0,ok",
			"not-a-date,,,,,,,,,,,,bad row",
			"2026-10-02,,6,45,,,1000,,,5000,,1,junk day",
		].join("\n");
		const res = await postImport(token, "daily_logs", csv);
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			imported: number;
			skipped: number;
			errors: { row: number; message: string }[];
		};
		expect(body.imported).toBe(2);
		expect(body.skipped).toBe(0);
		expect(body.errors).toHaveLength(1);
		expect(body.errors[0].row).toBe(3);

		const list = await SELF.fetch(`${API}/api/daily-logs?from=2026-10-01&to=2026-10-31`, {
			headers: authHeaders(token),
		});
		const { daily_logs } = (await list.json()) as { daily_logs: unknown[] };
		expect(daily_logs).toHaveLength(2);
	});

	it("upserts daily_logs on reimport without duplicating", async () => {
		const { token } = await registerAndLogin();
		const csv = `${DAILY_HEADER}\n2026-10-05,08:00,7,,,,,,,,,,`;
		const first = await postImport(token, "daily_logs", csv);
		expect(((await first.json()) as { imported: number }).imported).toBe(1);

		const second = await postImport(token, "daily_logs", csv);
		const body = (await second.json()) as { imported: number; errors: unknown[] };
		expect(body.errors).toHaveLength(0);

		const list = await SELF.fetch(`${API}/api/daily-logs`, {
			headers: authHeaders(token),
		});
		const { daily_logs } = (await list.json()) as { daily_logs: unknown[] };
		expect(daily_logs).toHaveLength(1);
	});

	it("imports weight_logs, skips exact duplicates and computes bmi", async () => {
		const { token } = await registerAndLogin({ height_cm: 180 });
		const csv = `${WEIGHT_HEADER}\n2026-10-01,80,\n2026-10-02,78.5,morning`;
		const res = await postImport(token, "weight_logs", csv);
		expect(res.status).toBe(200);
		expect(((await res.json()) as { imported: number }).imported).toBe(2);

		const again = await postImport(token, "weight_logs", csv);
		const body = (await again.json()) as { imported: number; skipped: number };
		expect(body.imported).toBe(0);
		expect(body.skipped).toBe(2);

		const list = await SELF.fetch(`${API}/api/weight-logs`, {
			headers: authHeaders(token),
		});
		const { weight_logs } = (await list.json()) as {
			weight_logs: { bmi: number | null }[];
		};
		expect(weight_logs[0].bmi).toBe(24.7);
	});

	it("rejects oversized imports with 413", async () => {
		const { token } = await registerAndLogin();
		const big = `${DAILY_HEADER}\n2026-10-01,,,,,,,,,,,,${"x".repeat(70 * 1024)}`;
		const res = await postImport(token, "daily_logs", big);
		expect(res.status).toBe(413);
	});

	it("enforces MAX_RECORDS_PER_USER during import", async () => {
		const { token } = await registerAndLogin();
		// MAX_RECORDS_PER_USER=6 in tests: 8 valid rows -> 6 imported, 2 errors.
		const rows = Array.from(
			{ length: 8 },
			(_, i) => `2021-05-${String(i + 1).padStart(2, "0")}`,
		).map((d) => `${d},,,,,,,,,,`);
		const res = await postImport(token, "daily_logs", `${DAILY_HEADER}\n${rows.join("\n")}`);
		const body = (await res.json()) as {
			imported: number;
			errors: { message: string }[];
		};
		expect(body.imported).toBe(6);
		expect(body.errors.filter((e) => e.message === "record_cap_reached")).toHaveLength(2);
	});

	it("rejects wrong headers and missing module", async () => {
		const { token } = await registerAndLogin();
		const badHeader = await postImport(token, "daily_logs", "a,b,c\n1,2,3");
		expect(badHeader.status).toBe(422);
		const noModule = await SELF.fetch(`${IMPORT_URL}/csv`, {
			method: "POST",
			headers: authHeaders(token),
			body: "x",
		});
		expect(noModule.status).toBe(422);
	});
});

describe("transfer isolation", () => {
	it("exports and imports only the authenticated user's data", async () => {
		const userA = await registerAndLogin();
		const userB = await registerAndLogin();
		await seedUser(userA.token);

		const exportB = await getExport(userB.token, "format=json");
		const bodyB = (await exportB.json()) as {
			daily_logs: unknown[];
			weight_logs: unknown[];
		};
		expect(bodyB.daily_logs).toHaveLength(0);
		expect(bodyB.weight_logs).toHaveLength(0);

		// User B imports their own data; user A's export stays untouched.
		await postImport(userB.token, "daily_logs", `${DAILY_HEADER}\n2026-10-09,,,,,,,,,,,,`);
		const exportA = await getExport(userA.token, "format=json");
		const bodyA = (await exportA.json()) as { daily_logs: { log_date: string }[] };
		expect(bodyA.daily_logs.map((l) => l.log_date)).toEqual(["2026-11-01"]);
	});
});
