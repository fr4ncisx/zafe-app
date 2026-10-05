import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { env } from "@/lib/env";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const TOKEN_BYTES = 32;

/**
 * Version prefix on every ciphertext, so a future key rotation can decrypt old
 * rows while new writes use the current key.
 */
export const CURRENT_KEY_VERSION = "v1";

type Keyring = Record<string, Buffer>;

/**
 * Current keys only. Rotating a key means adding the previous version here
 * until every row has been re-encrypted, then dropping it.
 */
const keyring: Keyring = {
  [CURRENT_KEY_VERSION]: Buffer.from(env.CONTACT_ENCRYPTION_KEY, "base64"),
};

const tokenSecret = Buffer.from(env.TOKEN_SECRET, "base64");

function parsePayload(payload: string): {
  version: string;
  iv: Buffer;
  tag: Buffer;
  ciphertext: Buffer;
} {
  const separator = payload.indexOf(":");

  if (separator <= 0) {
    throw new Error("Ciphertext is missing its version prefix.");
  }

  const version = payload.slice(0, separator);
  const raw = Buffer.from(payload.slice(separator + 1), "base64");

  // A payload of exactly iv + tag is structurally valid: it holds an empty
  // plaintext. The Zod layer rejects empty contacts long before this point.
  if (raw.length < IV_BYTES + TAG_BYTES) {
    throw new Error("Ciphertext is too short to be valid.");
  }

  return {
    version,
    iv: raw.subarray(0, IV_BYTES),
    tag: raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES),
    ciphertext: raw.subarray(IV_BYTES + TAG_BYTES),
  };
}

/**
 * Encrypts a contact value with AES-256-GCM.
 * Output format: `v1:base64(iv || authTag || ciphertext)`.
 */
export function encryptContact(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, keyring[CURRENT_KEY_VERSION], iv);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const payload = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);

  return `${CURRENT_KEY_VERSION}:${payload.toString("base64")}`;
}

/**
 * Decrypts a value produced by encryptContact. Throws when the payload was
 * tampered with, truncated, or encrypted under an unknown key version.
 */
export function decryptContact(payload: string): string {
  const { version, iv, tag, ciphertext } = parsePayload(payload);

  const key = keyring[version];

  if (!key) {
    throw new Error(`Unknown ciphertext key version: ${version}`);
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

/**
 * One time private token handed to the poster. Shown exactly once, never
 * stored, only its HMAC is persisted.
 */
export function generateDeletionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** HMAC-SHA256 of a token, hex encoded. */
export function hashToken(token: string): string {
  return createHmac("sha256", tokenSecret).update(token, "utf8").digest("hex");
}

/**
 * Constant time comparison of a presented token against a stored hash.
 * Returns false instead of throwing when the shapes do not match.
 */
export function verifyToken(token: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashToken(token), "hex");
  const expected = Buffer.from(storedHash, "hex");

  if (candidate.length !== expected.length) {
    // Still burn a comparison so the answer does not depend on length alone.
    timingSafeEqual(candidate, candidate);

    return false;
  }

  return timingSafeEqual(candidate, expected);
}

/** Ready to store pair for a new listing. */
export function createTokenPair(): { token: string; tokenHash: string } {
  const token = generateDeletionToken();

  return { token, tokenHash: hashToken(token) };
}

/** Guard used by tests and diagnostics. Never call it with real data. */
export function keyringSizes(): Record<string, number> {
  return Object.fromEntries(
    Object.entries(keyring).map(([version, key]) => [version, key.length]),
  );
}

export const cryptoConstants = {
  algorithm: ALGORITHM,
  ivBytes: IV_BYTES,
  tagBytes: TAG_BYTES,
  keyBytes: KEY_BYTES,
  tokenBytes: TOKEN_BYTES,
} as const;
