/**
 * Local S3 server for development and integration tests.
 *
 * Usage:
 *   bun run storage:local
 *
 * It serves the bucket used by the presigned upload flow so the whole
 * publishing path can be exercised with nothing deployed anywhere. Point
 * OBJECT_STORAGE_ENDPOINT at the printed URL in `.env`.
 *
 * The bucket ships with a CORS rule because the browser uploads the photo
 * directly: without it the preflight fails and the visitor sees "Falló la
 * subida de la foto". Whatever server ends up holding the photos needs the same
 * rule.
 *
 * This is the development default rather than MinIO because it is already
 * installed and needs no container. MinIO is the choice for a machine that will
 * exist: it speaks S3 like this one does, so adopting it is six values in `.env`
 * and nothing in the code.
 */
import { mkdirSync } from "node:fs";

import S3rver from "s3rver";

const PORT = Number(process.env.S3RVER_PORT ?? 4568);
const ADDRESS = process.env.S3RVER_ADDRESS ?? "127.0.0.1";
const DIRECTORY = process.env.S3RVER_DIR ?? ".s3rver";
const BUCKET = process.env.S3RVER_BUCKET ?? "zafe-local";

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

mkdirSync(DIRECTORY, { recursive: true });

const server = new S3rver({
  address: ADDRESS,
  port: PORT,
  silent: false,
  directory: DIRECTORY,
  configureBuckets: [{ name: BUCKET, configs: [CORS_CONFIG] }],
});

const address = await server.run();

console.log(`S3 server listening on ${JSON.stringify(address)}`);
console.log(`Bucket "${BUCKET}"`);
console.log("Access key: S3RVER");
console.log("Secret key: S3RVER");
console.log("");
console.log("Set in .env:");
console.log(`  OBJECT_STORAGE_ENDPOINT="http://${ADDRESS}:${PORT}"`);
console.log(`  OBJECT_STORAGE_ACCESS_KEY_ID="S3RVER"`);
console.log(`  OBJECT_STORAGE_SECRET_ACCESS_KEY="S3RVER"`);
console.log(`  OBJECT_STORAGE_BUCKET="${BUCKET}"`);
console.log(`  OBJECT_STORAGE_PUBLIC_BASE_URL="http://${ADDRESS}:${PORT}/${BUCKET}"`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
