import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";

import { createLocalStorageConfiguration } from "../src/lib/local-storage-config";

const configuration = createLocalStorageConfiguration(process.env);
const client = new S3Client({
  region: configuration.region,
  endpoint: configuration.endpoint,
  forcePathStyle: true,
  credentials: {
    accessKeyId: configuration.accessKeyId,
    secretAccessKey: configuration.secretAccessKey,
  },
});

async function ensureBucket(): Promise<void> {
  try {
    await client.send(
      new HeadBucketCommand({ Bucket: configuration.bucket }),
    );
  } catch (error) {
    const missingBucket =
      error instanceof S3ServiceException &&
      (error.name === "NotFound" || error.$metadata.httpStatusCode === 404);

    if (!missingBucket) {
      throw error;
    }

    try {
      await client.send(
        new CreateBucketCommand({ Bucket: configuration.bucket }),
      );
    } catch (createError) {
      const alreadyCreated =
        createError instanceof S3ServiceException &&
        ["BucketAlreadyExists", "BucketAlreadyOwnedByYou"].includes(
          createError.name,
        );

      if (!alreadyCreated) {
        throw createError;
      }
    }
  }

  await client.send(
    new PutBucketPolicyCommand({
      Bucket: configuration.bucket,
      Policy: configuration.bucketPolicy,
    }),
  );
}

try {
  await ensureBucket();
  process.stdout.write(
    `Local RustFS bucket "${configuration.bucket}" is ready for ${configuration.endpoint}.\n`,
  );
} catch (error) {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  process.stderr.write(
    `Could not initialize local RustFS storage (${errorName}). Start the local stack with "bun run dev:stack" and retry.\n`,
  );
  process.exitCode = 1;
}
