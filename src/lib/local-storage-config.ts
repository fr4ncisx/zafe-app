type LocalStorageEnvironment = Readonly<Record<string, string | undefined>>;

export type LocalStorageConfiguration = {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  bucketPolicy: string;
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BUCKET_NAME_PATTERN = /^[a-z0-9](?:[a-z0-9.-]{1,61}[a-z0-9])?$/;

export function createLocalStorageConfiguration(
  environment: LocalStorageEnvironment,
): LocalStorageConfiguration {
  const endpoint = new URL(
    environment.OBJECT_STORAGE_ENDPOINT ?? "http://127.0.0.1:9000",
  );
  const hostname = endpoint.hostname.toLowerCase();
  const isLoopback = LOCAL_HOSTS.has(hostname);

  if (
    endpoint.protocol !== "http:" ||
    !isLoopback ||
    endpoint.port !== "9000" ||
    endpoint.username ||
    endpoint.password ||
    endpoint.pathname !== "/" ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error(
      "storage:local only supports an HTTP loopback endpoint",
    );
  }

  const bucket = environment.OBJECT_STORAGE_BUCKET ?? "zafe-local";

  if (
    bucket.length < 3 ||
    bucket.length > 63 ||
    !BUCKET_NAME_PATTERN.test(bucket) ||
    bucket.includes("..") ||
    bucket.includes(".-") ||
    bucket.includes("-.") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(bucket)
  ) {
    throw new Error("OBJECT_STORAGE_BUCKET must be a valid S3 bucket name");
  }

  const bucketPolicy = JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Sid: "PublicPhotoRead",
        Effect: "Allow",
        Principal: "*",
        Action: ["s3:GetObject"],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      },
    ],
  });

  return {
    endpoint: endpoint.toString().replace(/\/$/, ""),
    region: environment.OBJECT_STORAGE_REGION || "us-east-1",
    accessKeyId: environment.OBJECT_STORAGE_ACCESS_KEY_ID || "ZAFELOCAL",
    secretAccessKey:
      environment.OBJECT_STORAGE_SECRET_ACCESS_KEY ||
      "zafe-local-only-password",
    bucket,
    bucketPolicy,
  };
}
