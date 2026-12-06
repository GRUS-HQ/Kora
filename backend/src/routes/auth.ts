import { Hono, type Context } from "hono";
import { hashPassword, verifyPassword } from "../auth/password";
import { signJwt } from "../auth/jwt";
import { authMiddleware, type AuthVariables } from "../auth/middleware";
import type { EnvBindings } from "../types";

type AuthEnv = { Bindings: EnvBindings; Variables: AuthVariables };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUPPORTED_LANGS = new Set(["pt-PT", "en"]);
const MIN_PASSWORD_LENGTH = 8;
const DEFAULT_JWT_TTL = 604_800; // 7 days

function apiError(
	c: Context<AuthEnv>,
	error: string,
	message: string,
	status: 400 | 401 | 409 | 429 | 500,
): Response {
	return c.json({ error, message }, status);
}

/** Parses a positive integer env var. Returns null when missing/invalid —
 * guardrails must never silently fall back to "unlimited" (ALPHA.md). */
function parsePositiveInt(value: string | undefined): number | null {
	if (value === undefined) return null;
	const n = Number(value);
	return Number.isInteger(n) && n > 0 ? n : null;
}

interface RegisterBody {
	email?: unknown;
	password?: unknown;
	height_cm?: unknown;
	birth_date?: unknown;
	preferred_lang?: unknown;
}

function validateRegisterBody(body: RegisterBody):
	| {
			email: string;
			password: string;
			height_cm: number | null;
			birth_date: string | null;
			preferred_lang: string;
	  }
	| { error: string } {
	if (typeof body.email !== "string" || !EMAIL_RE.test(body.email)) {
		return { error: "email must be a valid email address." };
	}
	if (
		typeof body.password !== "string" ||
		body.password.length < MIN_PASSWORD_LENGTH
	) {
		return { error: `password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
	}
	let heightCm: number | null = null;
	if (body.height_cm !== undefined && body.height_cm !== null) {
		if (typeof body.height_cm !== "number" || !(body.height_cm > 0)) {
			return { error: "height_cm must be a positive number." };
		}
		heightCm = body.height_cm;
	}
	let birthDate: string | null = null;
	if (body.birth_date !== undefined && body.birth_date !== null) {
		if (typeof body.birth_date !== "string" || !DATE_RE.test(body.birth_date)) {
			return { error: "birth_date must be YYYY-MM-DD." };
		}
		birthDate = body.birth_date;
	}
	let preferredLang = "pt-PT";
	if (body.preferred_lang !== undefined && body.preferred_lang !== null) {
		if (
			typeof body.preferred_lang !== "string" ||
			!SUPPORTED_LANGS.has(body.preferred_lang)
		) {
			return { error: "preferred_lang must be pt-PT or en." };
		}
		preferredLang = body.preferred_lang;
	}
	return {
		email: body.email,
		password: body.password,
		height_cm: heightCm,
		birth_date: birthDate,
		preferred_lang: preferredLang,
	};
}

export const authRoutes = new Hono<AuthEnv>();

authRoutes.post("/register", async (c) => {
	let body: RegisterBody;
	try {
		body = (await c.req.json()) as RegisterBody;
	} catch {
		return apiError(c, "validation_error", "Request body must be valid JSON.", 400);
	}
	const valid = validateRegisterBody(body ?? {});
	if ("error" in valid) {
		return apiError(c, "validation_error", valid.error, 400);
	}

	const maxUsers = parsePositiveInt(c.env.MAX_USERS);
	if (maxUsers === null) {
		return apiError(c, "internal_server_error", "User limit is not configured.", 500);
	}
	const userCount = await c.env.DB.prepare(
		"SELECT COUNT(*) AS count FROM users",
	).first<{ count: number }>();
	if ((userCount?.count ?? 0) >= maxUsers) {
		return apiError(c, "user_cap_reached", "Registration limit reached.", 429);
	}

	const existing = await c.env.DB.prepare(
		"SELECT id FROM users WHERE email = ?",
	)
		.bind(valid.email)
		.first<{ id: string }>();
	if (existing) {
		return apiError(c, "email_taken", "Email is already registered.", 409);
	}

	const id = crypto.randomUUID();
	const passwordHash = await hashPassword(valid.password);
	await c.env.DB.prepare(
		`INSERT INTO users (id, email, password_hash, height_cm, birth_date, preferred_lang)
		 VALUES (?, ?, ?, ?, ?, ?)`,
	)
		.bind(
			id,
			valid.email,
			passwordHash,
			valid.height_cm,
			valid.birth_date,
			valid.preferred_lang,
		)
		.run();

	return c.json({ id, email: valid.email }, 201);
});

authRoutes.post("/login", async (c) => {
	let body: { email?: unknown; password?: unknown };
	try {
		body = (await c.req.json()) as typeof body;
	} catch {
		return apiError(c, "validation_error", "Request body must be valid JSON.", 400);
	}
	if (typeof body?.email !== "string" || typeof body?.password !== "string") {
		return apiError(c, "validation_error", "email and password are required.", 400);
	}

	const user = await c.env.DB.prepare(
		`SELECT id, email, password_hash, height_cm, preferred_lang
		 FROM users WHERE email = ?`,
	)
		.bind(body.email)
		.first<{
			id: string;
			email: string;
			password_hash: string;
			height_cm: number | null;
			preferred_lang: string;
		}>();

	// Same error for unknown email and wrong password: do not reveal which failed.
	const passwordOk =
		user !== null && (await verifyPassword(body.password, user.password_hash));
	if (!user || !passwordOk) {
		return apiError(c, "invalid_credentials", "Invalid email or password.", 401);
	}

	if (!c.env.JWT_SECRET) {
		return apiError(c, "internal_server_error", "Authentication is not configured.", 500);
	}
	const ttl = parsePositiveInt(c.env.JWT_EXPIRES_IN_SECONDS) ?? DEFAULT_JWT_TTL;
	const token = await signJwt({ sub: user.id, email: user.email }, c.env.JWT_SECRET, ttl);

	return c.json({
		token,
		user: {
			id: user.id,
			email: user.email,
			height_cm: user.height_cm,
			preferred_lang: user.preferred_lang,
		},
	});
});

// Stateless JWT: logout is a client-side concern, the server just acknowledges.
authRoutes.post("/logout", authMiddleware, (c) => c.body(null, 204));
