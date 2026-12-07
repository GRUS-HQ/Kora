import { SELF } from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import { applyMigrations, authHeaders, registerAndLogin } from "./helpers";

beforeAll(applyMigrations);

const API = "https://example.com";
const URL = `${API}/api/daily-logs`;

interface DailyLog {
	id: string;
	log_date: string;
	wake_time: string | null;
	sleep_hours: number | null;
	junk_intake: number | null;
	steps: number | null;
	updated_at: string;
	[key: string]: unknown;
}

function postLog(token: string, body: unknown) {
	return SELF.fetch(URL, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...authHeaders(token) },
		body: JSON.stringify(body),
	});
}

function getLogs(token: string, query = "") {
	return SELF.fetch(`${URL}${query}`, { headers: authHeaders(token) });
}

describe("daily-logs", () => {
	it("creates a log and returns the full record", async () => {
		const { token } = await registerAndLogin();
		const res = await postLog(token, {
			log_date: "2026-12-01",
			wake_time: "07:30",
			sleep_hours: 7,
			sleep_minutes: 30,
			water_ml: 2000,
			steps: 8500,
			junk_intake: 1,
			notes: "first entry",
		});
		expect(res.status).toBe(201);
		const log = (await res.json()) as DailyLog;
		expect(log.id).toBeTruthy();
		expect(log.log_date).toBe("2026-12-01");
		expect(log.wake_time).toBe("07:30");
		expect(log.sleep_hours).toBe(7);
		expect(log.sleep_minutes).toBe(30);
		expect(log.junk_intake).toBe(1);
		expect(log.created_at).toBeTruthy();
		expect(log.updated_at).toBeTruthy();
	});

	it("defaults junk_intake to 0 when omitted", async () => {
		const { token } = await registerAndLogin();
		const res = await postLog(token, { log_date: "2026-12-02" });
		expect(res.status).toBe(201);
		expect(((await res.json()) as DailyLog).junk_intake).toBe(0);
	});

	it("accepts backfill for past dates", async () => {
		const { token } = await registerAndLogin();
		const res = await postLog(token, {
			log_date: "2020-01-15",
			sleep_hours: 6,
		});
		expect(res.status).toBe(201);
	});

	it("upserts on the same log_date without duplicating", async () => {
		const { token } = await registerAndLogin();
		const first = await postLog(token, {
			log_date: "2026-12-03",
			sleep_hours: 6,
		});
		expect(first.status).toBe(201);
		const firstLog = (await first.json()) as DailyLog;

		const second = await postLog(token, {
			log_date: "2026-12-03",
			sleep_hours: 8,
		});
		expect(second.status).toBe(200);
		const secondLog = (await second.json()) as DailyLog;
		expect(secondLog.id).toBe(firstLog.id);
		expect(secondLog.sleep_hours).toBe(8);

		const list = await getLogs(token, "?from=2026-12-03&to=2026-12-03");
		const { daily_logs } = (await list.json()) as { daily_logs: DailyLog[] };
		expect(daily_logs).toHaveLength(1);
	});

	it("filters by from/to and orders by log_date", async () => {
		const { token } = await registerAndLogin();
		for (const date of ["2026-11-02", "2026-11-01", "2026-12-05"]) {
			await postLog(token, { log_date: date });
		}
		const res = await getLogs(token, "?from=2026-11-01&to=2026-11-30");
		expect(res.status).toBe(200);
		const { daily_logs } = (await res.json()) as { daily_logs: DailyLog[] };
		expect(daily_logs.map((l) => l.log_date)).toEqual([
			"2026-11-01",
			"2026-11-02",
		]);
	});

	it("rejects invalid date filters and payloads with 422", async () => {
		const { token } = await registerAndLogin();
		expect((await getLogs(token, "?from=not-a-date")).status).toBe(422);
		expect((await getLogs(token, "?to=2026-13-99")).status).toBe(422);
		expect((await postLog(token, { log_date: "01/12/2026" })).status).toBe(422);
		expect(
			(await postLog(token, { log_date: "2026-12-04", junk_intake: 2 })).status,
		).toBe(422);
		expect(
			(await postLog(token, { log_date: "2026-12-04", steps: -5 })).status,
		).toBe(422);
		expect(
			(await postLog(token, { log_date: "2026-12-04", sleep_minutes: 60 })).status,
		).toBe(422);
		expect(
			(await postLog(token, { log_date: "2026-12-04", sleep_minutes: 7.5 })).status,
		).toBe(422);
		expect((await postLog(token, {})).status).toBe(422);
	});

	it("requires authentication", async () => {
		const res = await SELF.fetch(URL);
		expect(res.status).toBe(401);
	});

	it("isolates records between users (PATCH/DELETE return 404)", async () => {
		const userA = await registerAndLogin();
		const userB = await registerAndLogin();

		const created = await postLog(userA.token, { log_date: "2026-12-06" });
		const log = (await created.json()) as DailyLog;

		const patchB = await SELF.fetch(`${URL}/${log.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json", ...authHeaders(userB.token) },
			body: JSON.stringify({ sleep_hours: 9 }),
		});
		expect(patchB.status).toBe(404);

		const deleteB = await SELF.fetch(`${URL}/${log.id}`, {
			method: "DELETE",
			headers: authHeaders(userB.token),
		});
		expect(deleteB.status).toBe(404);

		// User B's list must not contain user A's record.
		const listB = await getLogs(userB.token);
		const { daily_logs } = (await listB.json()) as { daily_logs: DailyLog[] };
		expect(daily_logs.find((l) => l.id === log.id)).toBeUndefined();

		// User A can still patch and delete their own record.
		const patchA = await SELF.fetch(`${URL}/${log.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json", ...authHeaders(userA.token) },
			body: JSON.stringify({ sleep_hours: 7 }),
		});
		expect(patchA.status).toBe(200);
		expect(((await patchA.json()) as DailyLog).sleep_hours).toBe(7);

		const deleteA = await SELF.fetch(`${URL}/${log.id}`, {
			method: "DELETE",
			headers: authHeaders(userA.token),
		});
		expect(deleteA.status).toBe(204);

		const deleteAgain = await SELF.fetch(`${URL}/${log.id}`, {
			method: "DELETE",
			headers: authHeaders(userA.token),
		});
		expect(deleteAgain.status).toBe(404);
	});

	it("blocks new records at MAX_RECORDS_PER_USER but not upserts", async () => {
		const { token } = await registerAndLogin();
		// Test env sets MAX_RECORDS_PER_USER=6.
		const dates = [
			"2020-02-01",
			"2020-02-02",
			"2020-02-03",
			"2020-02-04",
			"2020-02-05",
			"2020-02-06",
		];
		for (const date of dates) {
			expect((await postLog(token, { log_date: date })).status).toBe(201);
		}
		const capped = await postLog(token, { log_date: "2020-02-07" });
		expect(capped.status).toBe(429);
		expect(((await capped.json()) as { error: string }).error).toBe(
			"record_cap_reached",
		);

		// Upserting an existing log_date must not be blocked by the cap.
		const upsert = await postLog(token, {
			log_date: "2020-02-01",
			sleep_hours: 9,
		});
		expect(upsert.status).toBe(200);
		expect(((await upsert.json()) as DailyLog).sleep_hours).toBe(9);
	});
});
