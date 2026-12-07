/**
 * Typed API client for the Kora backend.
 * Attaches the JWT as `Authorization: Bearer` and clears the session on 401.
 */

const TOKEN_KEY = "kora_token";
const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

export function getToken(): string | null {
	return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
	localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
	localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
	status: number;
	code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.status = status;
		this.code = code;
	}
}

interface ApiOptions {
	method?: string;
	body?: unknown;
	headers?: Record<string, string>;
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
	const headers: Record<string, string> = { ...options.headers };
	const token = getToken();
	if (token) headers["Authorization"] = `Bearer ${token}`;
	if (options.body !== undefined) headers["Content-Type"] = "application/json";

	const res = await fetch(`${API_BASE}/api${path}`, {
		method: options.method ?? "GET",
		headers,
		body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
	});

	if (res.status === 401) {
		clearToken();
		if (window.location.pathname !== "/login") {
			window.location.href = "/login";
		}
		throw new ApiError(401, "unauthorized", "Session expired.");
	}

	if (!res.ok) {
		let code = "error";
		let message = res.statusText;
		try {
			const data = (await res.json()) as { error?: string; message?: string };
			code = data.error ?? code;
			message = data.message ?? message;
		} catch {
			// non-JSON error body
		}
		throw new ApiError(res.status, code, message);
	}

	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
}

export const api = {
	get: <T>(path: string) => request<T>(path),
	post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
	patch: <T>(path: string, body: unknown) =>
		request<T>(path, { method: "PATCH", body }),
	delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

/** Downloads an authenticated endpoint (export CSV/JSON, templates). */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
	const token = getToken();
	const res = await fetch(`${API_BASE}/api${path}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) throw new ApiError(res.status, "download_failed", res.statusText);

	const disposition = res.headers.get("Content-Disposition") ?? "";
	const match = /filename="?([^";]+)"?/.exec(disposition);
	const blob = await res.blob();
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = match?.[1] ?? fallbackName;
	a.click();
	URL.revokeObjectURL(url);
}

/** Uploads a raw CSV file to an import endpoint. */
export async function uploadCsv<T>(module: string, file: File): Promise<T> {
	const token = getToken();
	const res = await fetch(`${API_BASE}/api/import/csv?module=${module}`, {
		method: "POST",
		headers: {
			"Content-Type": "text/csv",
			...(token ? { Authorization: `Bearer ${token}` } : {}),
		},
		body: file,
	});
	if (res.status === 401) {
		clearToken();
		window.location.href = "/login";
		throw new ApiError(401, "unauthorized", "Session expired.");
	}
	const data = (await res.json().catch(() => ({}))) as {
		error?: string;
		message?: string;
	};
	if (!res.ok) {
		throw new ApiError(res.status, data.error ?? "error", data.message ?? res.statusText);
	}
	return data as T;
}

// ---------------------------------------------------------------------------
// API types
// ---------------------------------------------------------------------------

export interface AuthUser {
	id: string;
	email: string;
	height_cm: number | null;
	preferred_lang: string;
}

export interface DailyLog {
	id: string;
	log_date: string;
	wake_time: string | null;
	sleep_hours: number | null;
	sleep_minutes: number | null;
	sleep_quality: number | null;
	energy_level: number | null;
	water_ml: number | null;
	exercise_min: number | null;
	study_min: number | null;
	steps: number | null;
	screen_hours: number | null;
	junk_intake: number | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
}

export interface WeightLog {
	id: string;
	weight_kg: number;
	bmi: number | null;
	measured_at: string;
	note: string | null;
	created_at: string;
}

export interface StatsSummary {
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

export interface ImportResult {
	module: string;
	imported: number;
	skipped: number;
	errors: { row: number; message: string }[];
}
