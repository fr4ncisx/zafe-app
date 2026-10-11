import { mkdirSync } from "node:fs";

export async function ensureLocalStorage(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    return;
  }

  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT ?? "";
  const address = process.env.S3RVER_ADDRESS ?? "127.0.0.1";
  if (!endpoint.includes("4568")) {
    return;
  }

  try {
    const res = await fetch("http://127.0.0.1:4568", {
      signal: AbortSignal.timeout(600),
    });
    if (res.ok) {
      return;
    }
  } catch {}

  try {
    const S3rverModule = await import("s3rver");
    const S3rver = S3rverModule.default;

    const CORS_CONFIG = `<?xml version="1.0" encoding="UTF-8"?>
<CORSConfiguration>
  <CORSRule>
    <AllowedOrigin>*</AllowedOrigin>
    <AllowedMethod>PUT</AllowedMethod>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedMethod>HEAD</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <ExposeHeader>ETag</ExposeHeader>
    <MaxAgeSeconds>3000</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>`;

    const DIRECTORY = process.env.S3RVER_DIR ?? ".s3rver";
    const BUCKET = process.env.S3RVER_BUCKET ?? "zafe-local";

    mkdirSync(DIRECTORY, { recursive: true });

    const server = new S3rver({
      address,
      port: 4568,
      silent: true,
      directory: DIRECTORY,
      configureBuckets: [{ name: BUCKET, configs: [CORS_CONFIG] }],
    });

    await server.run();
  } catch {}
}
