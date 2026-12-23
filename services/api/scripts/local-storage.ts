import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";

const endpoint = (process.env.OBJECT_STORAGE_ENDPOINT ?? "http://127.0.0.1:9000").replace(/\/+$/, "");
const region = process.env.OBJECT_STORAGE_REGION ?? "us-east-1";
const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY_ID ?? "ZAFELOCAL";
const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY ?? "zafe-local-only-password";
const bucket = process.env.OBJECT_STORAGE_BUCKET ?? "zafe-local";

const bucketPolicy = JSON.stringify({
  Version: "2012-10-17",
  Statement: [
    {
      Effect: "Allow",
      Principal: { AWS: ["*"] },
      Action: ["s3:GetObject"],
      Resource: [`arn:aws:s3:::${bucket}/*`],
    },
  ],
});

const client = new S3Client({
  region,
  endpoint,
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});

async function ensureBucket(): Promise<void> {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch (error) {
    const missing =
      error instanceof S3ServiceException &&
      (error.name === "NotFound" || error.$metadata.httpStatusCode === 404);
    if (!missing) throw error;
    try {
      await client.send(new CreateBucketCommand({ Bucket: bucket }));
    } catch (createError) {
      const exists =
        createError instanceof S3ServiceException &&
        ["BucketAlreadyExists", "BucketAlreadyOwnedByYou"].includes(createError.name);
      if (!exists) throw createError;
    }
  }

  await client.send(new PutBucketPolicyCommand({ Bucket: bucket, Policy: bucketPolicy }));
}

await ensureBucket();
process.stdout.write(`Local object storage bucket ready: ${bucket} (${endpoint})\n`);
