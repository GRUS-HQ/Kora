import { SELF } from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import { applyMigrations, authHeaders, registerAndLogin } from "./helpers";

beforeAll(applyMigrations);

const API = "https://example.com";
const SUMMARY_URL = `${API}/api/stats/summary`;

interface StatsResponse {
	from: string;
	to: string;
	daily_logs: {
		days_logged: number;
		avg_sleep_hours: number | null;
		total_water_ml: number | null;
		total_steps: number | null;
		total_exercise_min: number | null;
		total_study_min: number | null;
		total_screen_hours: number | null;
		junk_days: number;
	};
	weight: {
		latest_kg: number | null;
		min_kg: number | null;
		max_kg: number | null;
		avg_kg: number | null;
		change_kg: number | null;
	};
}

async function getSummary(token: string, query = "") {
	return SELF.fetch(`${SUMMARY_URL}${query}`, { headers: authHeaders(token) });
}

async function postDaily(token: string, body: unknown) {
	return SELF.fetch(`${API}/api/daily-logs`, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...authHeaders(token) },
		body: JSON.stringify(body),
	});
}

async function postWeight(token: string, body: unknown) {
	return SELF.fetch(`${API}/api/weight-logs`, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...authHeaders(token) },
		body: JSON.stringify(body),
	});
}

describe("stats summary", () => {
	it("aggregates daily_logs and weight_logs for the period", async () => {
		const { token } = await registerAndLogin({ height_cm: 180 });

		await postDaily(token, {
			log_date: "2026-11-01",
			sleep_hours: 6,
			sleep_minutes: 30,
			water_ml: 1000,
			steps: 5000,
			exercise_min: 30,
			study_min: 60,
			screen_hours: 2,
			junk_intake: 1,
		});
		await postDaily(token, {
			log_date: "2026-11-02",
			sleep_hours: 8,
			water_ml: 2000,
			steps: 7000,
			exercise_min: 45,
			study_min: 120,
			screen_hours: 3.5,
			junk_intake: 0,
		});
		// Outside the queried period: must not be counted.
		await postDaily(token, { log_date: "2026-12-15", sleep_hours: 12 });

		await postWeight(token, { weight_kg: 80, measured_at: "2026-11-01" });
		await postWeight(token, { weight_kg: 78.5, measured_at: "2026-11-10T08:00:00.000Z" });

		const res = await getSummary(token, "?from=2026-11-01&to=2026-11-30");
		expect(res.status).toBe(200);
		const stats = (await res.json()) as StatsResponse;
		expect(stats.from).toBe("2026-11-01");
		expect(stats.to).toBe("2026-11-30");

		expect(stats.daily_logs.days_logged).toBe(2);
		expect(stats.daily_logs.avg_sleep_hours).toBe(7.25);
		expect(stats.daily_logs.total_water_ml).toBe(3000);
		expect(stats.daily_logs.total_steps).toBe(12000);
		expect(stats.daily_logs.total_exercise_min).toBe(75);
		expect(stats.daily_logs.total_study_min).toBe(180);
		expect(stats.daily_logs.total_screen_hours).toBe(5.5);
		expect(stats.daily_logs.junk_days).toBe(1);

		expect(stats.weight.latest_kg).toBe(78.5);
		expect(stats.weight.min_kg).toBe(78.5);
		expect(stats.weight.max_kg).toBe(80);
		expect(stats.weight.avg_kg).toBe(79.25);
		expect(stats.weight.change_kg).toBe(-1.5);
	});

	it("returns nulls when the user has no data in the period", async () => {
		const { token } = await registerAndLogin();
		const res = await getSummary(token, "?from=2020-01-01&to=2020-01-31");
		expect(res.status).toBe(200);
		const stats = (await res.json()) as StatsResponse;
		expect(stats.daily_logs.days_logged).toBe(0);
		expect(stats.daily_logs.avg_sleep_hours).toBeNull();
		expect(stats.daily_logs.total_water_ml).toBeNull();
		expect(stats.daily_logs.junk_days).toBe(0);
		expect(stats.weight.latest_kg).toBeNull();
		expect(stats.weight.min_kg).toBeNull();
		expect(stats.weight.max_kg).toBeNull();
		expect(stats.weight.avg_kg).toBeNull();
		expect(stats.weight.change_kg).toBeNull();
	});

	it("defaults to the last 30 days when from/to are omitted", async () => {
		const { token } = await registerAndLogin();
		const res = await getSummary(token);
		expect(res.status).toBe(200);
		const stats = (await res.json()) as StatsResponse;
		const spanDays =
			(new Date(`${stats.to}T00:00:00Z`).getTime() -
				new Date(`${stats.from}T00:00:00Z`).getTime()) /
			86_400_000;
		expect(spanDays).toBe(29);
	});

	it("rejects invalid or incomplete date params with 422", async () => {
		const { token } = await registerAndLogin();
		expect((await getSummary(token, "?from=not-a-date&to=2026-01-01")).status).toBe(422);
		expect((await getSummary(token, "?from=2026-13-99&to=2026-01-01")).status).toBe(422);
		expect((await getSummary(token, "?from=2026-02-01&to=2026-01-01")).status).toBe(422);
		expect((await getSummary(token, "?from=2026-01-01")).status).toBe(422);
	});

	it("requires authentication", async () => {
		expect((await SELF.fetch(SUMMARY_URL)).status).toBe(401);
	});

	it("isolates stats strictly per user", async () => {
		const userA = await registerAndLogin();
		const userB = await registerAndLogin();

		await postDaily(userA.token, {
			log_date: "2026-11-10",
			sleep_hours: 9,
			water_ml: 3000,
		});
		await postWeight(userA.token, { weight_kg: 85, measured_at: "2026-11-10" });

		const resB = await getSummary(userB.token, "?from=2026-11-01&to=2026-11-30");
		expect(resB.status).toBe(200);
		const statsB = (await resB.json()) as StatsResponse;
		expect(statsB.daily_logs.days_logged).toBe(0);
		expect(statsB.daily_logs.total_water_ml).toBeNull();
		expect(statsB.weight.latest_kg).toBeNull();
	});
});
