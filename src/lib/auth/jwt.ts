import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const JWT_HEADER = Buffer.from(
  JSON.stringify({ alg: "HS256", typ: "JWT" }),
  "utf8",
).toString("base64url");

export function signJwtPayload(
  payload: Record<string, unknown>,
  secret: string,
): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const data = `${JWT_HEADER}.${body}`;
  const signature = createHmac("sha256", secret)
    .update(data)
    .digest("base64url");

  return `${data}.${signature}`;
}

export function verifyJwtPayload<T extends Record<string, unknown>>(
  token: string,
  secret: string,
): T | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return null;
  }

  const [header, body, receivedSignature] = parts;
  if (header !== JWT_HEADER) {
    return null;
  }

  const data = `${header}.${body}`;
  const expectedSignature = createHmac("sha256", secret)
    .update(data)
    .digest("base64url");

  const receivedBuffer = Buffer.from(receivedSignature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const raw = Buffer.from(body, "base64url").toString("utf8");
    const payload = JSON.parse(raw) as T;

    if (
      typeof payload.exp === "number" &&
      Date.now() >= payload.exp * 1000
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

