/**
 * JWT HS256 sign/verify utilities based on the Web Crypto API.
 * Compatible with Cloudflare Workers (no Node.js APIs).
 *
 * Tokens are stateless: logout is a client-side concern and there is no
 * server-side blocklist (alpha decision).
 */

export interface JwtClaims {
	/** Subject — the authenticated user id. */
	sub: string;
	/** Registered email, informational only. */
	email?: string;
	/** Issued at (unix seconds). */
	iat: number;
	/** Expiration (unix seconds). */
	exp: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlEncode(input: string | Uint8Array): string {
	const bytes =
		typeof input === "string" ? encoder.encode(input) : input;
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(input: string): Uint8Array {
	const b64 = input.replace(/-/g, "+").replace(/_/g, "/");
	const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
	const binary = atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey(
		"raw",
		encoder.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign", "verify"],
	);
}

/** Signs a JWT with the given claims. `expiresInSeconds` defaults to 7 days. */
export async function signJwt(
	claims: { sub: string; email?: string },
	secret: string,
	expiresInSeconds = 604_800,
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const payload: JwtClaims = { ...claims, iat: now, exp: now + expiresInSeconds };
	const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
	const body = base64UrlEncode(JSON.stringify(payload));
	const key = await importHmacKey(secret);
	const signature = await crypto.subtle.sign(
		"HMAC",
		key,
		encoder.encode(`${header}.${body}`),
	);
	return `${header}.${body}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/**
 * Verifies a JWT signature and expiry. Returns the claims on success,
 * or null on any failure (malformed, bad signature, expired).
 */
export async function verifyJwt(
	token: string,
	secret: string,
): Promise<JwtClaims | null> {
	const parts = token.split(".");
	if (parts.length !== 3) return null;
	const [header, body, signature] = parts;

	let alg: unknown;
	let claims: JwtClaims;
	try {
		alg = (JSON.parse(decoder.decode(base64UrlDecode(header))) as { alg?: unknown })
			.alg;
		claims = JSON.parse(decoder.decode(base64UrlDecode(body))) as JwtClaims;
	} catch {
		return null;
	}
	if (alg !== "HS256") return null;
	if (typeof claims.sub !== "string" || typeof claims.exp !== "number") {
		return null;
	}
	if (claims.exp <= Math.floor(Date.now() / 1000)) return null;

	const key = await importHmacKey(secret);
	const valid = await crypto.subtle.verify(
		"HMAC",
		key,
		base64UrlDecode(signature) as BufferSource,
		encoder.encode(`${header}.${body}`),
	);
	if (!valid) return null;
	return claims;
}
