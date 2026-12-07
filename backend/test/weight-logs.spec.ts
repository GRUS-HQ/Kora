import { SELF } from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import { applyMigrations, authHeaders, registerAndLogin } from "./helpers";

beforeAll(applyMigrations);

const API = "https://example.com";
const URL = `${API}/api/weight-logs`;

interface WeightLog {
	id: string;
	weight_kg: number;
	bmi: number | null;
	measured_at: string;
	note: string | null;
	created_at: string;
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

describe("weight-logs", () => {
	it("creates a log and computes bmi server-side from height_cm", async () => {
		const { token } = await registerAndLogin({ height_cm: 180 });
		const res = await postLog(token, {
			weight_kg: 80,
			measured_at: "2026-12-01T08:00:00.000Z",
		});
		expect(res.status).toBe(201);
		const log = (await res.json()) as WeightLog;
		// 80 / (1.80^2) = 24.691... -> 24.7
		expect(log.bmi).toBe(24.7);
		expect(log.weight_kg).toBe(80);
	});

	it("stores bmi as null when the user has no height_cm", async () => {
		const { token } = await registerAndLogin();
		const res = await postLog(token, {
			weight_kg: 70,
			measured_at: "2026-12-01",
		});
		expect(res.status).toBe(201);
		expect(((await res.json()) as WeightLog).bmi).toBeNull();
	});

	it("ignores a client-sent bmi value", async () => {
		const { token } = await registerAndLogin({ height_cm: 180 });
		const res = await postLog(token, {
			weight_kg: 80,
			measured_at: "2026-12-01",
			bmi: 10, // must be ignored: bmi is always server-derived
		});
		expect(res.status).toBe(201);
		expect(((await res.json()) as WeightLog).bmi).toBe(24.7);
	});

	it("rejects invalid payloads with 422", async () => {
		const { token } = await registerAndLogin();
		expect((await postLog(token, { measured_at: "2026-12-01" })).status).toBe(422);
		expect(
			(await postLog(token, { weight_kg: 0, measured_at: "2026-12-01" })).status,
		).toBe(422);
		expect(
			(await postLog(token, { weight_kg: 70, measured_at: "not-a-date" })).status,
		).toBe(422);
		expect(
			(await postLog(token, { weight_kg: -1, measured_at: "2026-12-01" })).status,
		).toBe(422);
	});

	it("filters by from/to on the measured_at date and orders ascending", async () => {
		const { token } = await registerAndLogin();
		for (const measured_at of [
			"2026-11-05T10:00:00.000Z",
			"2026-11-01",
			"2026-12-10",
		]) {
			await postLog(token, { weight_kg: 70, measured_at });
		}
		const res = await getLogs(token, "?from=2026-11-01&to=2026-11-30");
		expect(res.status).toBe(200);
		const { weight_logs } = (await res.json()) as { weight_logs: WeightLog[] };
		expect(weight_logs.map((l) => l.measured_at.slice(0, 10))).toEqual([
			"2026-11-01",
			"2026-11-05",
		]);
	});

	it("requires authentication", async () => {
		expect((await SELF.fetch(URL)).status).toBe(401);
	});

	it("isolates records between users", async () => {
		const userA = await registerAndLogin({ height_cm: 175 });
		const userB = await registerAndLogin();

		const created = await postLog(userA.token, {
			weight_kg: 90,
			measured_at: "2026-12-02",
		});
		const log = (await created.json()) as WeightLog;
		expect(log.bmi).not.toBeNull();

		// User B cannot see, patch or delete user A's record.
		const listB = await getLogs(userB.token);
		const { weight_logs } = (await listB.json()) as { weight_logs: WeightLog[] };
		expect(weight_logs.find((l) => l.id === log.id)).toBeUndefined();

		const patchB = await SELF.fetch(`${URL}/${log.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json", ...authHeaders(userB.token) },
			body: JSON.stringify({ weight_kg: 50 }),
		});
		expect(patchB.status).toBe(404);

		const deleteB = await SELF.fetch(`${URL}/${log.id}`, {
			method: "DELETE",
			headers: authHeaders(userB.token),
		});
		expect(deleteB.status).toBe(404);

		// User A can patch; bmi is recalculated server-side.
		const patchA = await SELF.fetch(`${URL}/${log.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json", ...authHeaders(userA.token) },
			body: JSON.stringify({ weight_kg: 70, bmi: 5 }),
		});
		expect(patchA.status).toBe(200);
		const patched = (await patchA.json()) as WeightLog;
		// 70 / (1.75^2) = 22.857 -> 22.9
		expect(patched.weight_kg).toBe(70);
		expect(patched.bmi).toBe(22.9);

		const deleteA = await SELF.fetch(`${URL}/${log.id}`, {
			method: "DELETE",
			headers: authHeaders(userA.token),
		});
		expect(deleteA.status).toBe(204);
	});

	it("blocks new records at MAX_RECORDS_PER_USER", async () => {
		const { token } = await registerAndLogin();
		// Test env sets MAX_RECORDS_PER_USER=6.
		for (let day = 1; day <= 6; day++) {
			const res = await postLog(token, {
				weight_kg: 70,
				measured_at: `2020-03-${String(day).padStart(2, "0")}`,
			});
			expect(res.status).toBe(201);
		}
		const capped = await postLog(token, {
			weight_kg: 70,
			measured_at: "2020-03-07",
		});
		expect(capped.status).toBe(429);
		expect(((await capped.json()) as { error: string }).error).toBe(
			"record_cap_reached",
		);
	});
});
