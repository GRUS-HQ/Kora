/**
 * Password hashing utilities based on PBKDF2-SHA256 via the Web Crypto API.
 * Compatible with Cloudflare Workers (no Node.js APIs).
 *
 * Stored format: pbkdf2-sha256$<iterations>$<salt_b64>$<hash_b64>
 */

const ALGORITHM = "PBKDF2";
const HASH = "SHA-256";
const ITERATIONS = 100_000;
const KEY_BITS = 256;
const SALT_BYTES = 16;
const FORMAT_PREFIX = "pbkdf2-sha256";

function bytesToBase64(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
	const binary = atob(b64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

async function deriveBits(
	password: string,
	salt: Uint8Array,
	iterations: number,
): Promise<Uint8Array> {
	const keyMaterial = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(password),
		ALGORITHM,
		false,
		["deriveBits"],
	);
	const bits = await crypto.subtle.deriveBits(
		{ name: ALGORITHM, hash: HASH, salt: salt as BufferSource, iterations },
		keyMaterial,
		KEY_BITS,
	);
	return new Uint8Array(bits);
}

/** Hashes a password with a random salt. Returns the self-describing stored format. */
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
	const hash = await deriveBits(password, salt, ITERATIONS);
	return `${FORMAT_PREFIX}$${ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hash)}`;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
	return diff === 0;
}

/** Verifies a password against a stored hash. Returns false on any malformed input. */
export async function verifyPassword(
	password: string,
	stored: string,
): Promise<boolean> {
	const parts = stored.split("$");
	if (parts.length !== 4 || parts[0] !== FORMAT_PREFIX) return false;
	const iterations = Number(parts[1]);
	if (!Number.isInteger(iterations) || iterations <= 0) return false;

	let salt: Uint8Array;
	let expected: Uint8Array;
	try {
		salt = base64ToBytes(parts[2]);
		expected = base64ToBytes(parts[3]);
	} catch {
		return false;
	}
	if (salt.length === 0 || expected.length === 0) return false;

	const actual = await deriveBits(password, salt, iterations);
	return constantTimeEqual(actual, expected);
}
