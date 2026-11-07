import { describe, expect, it } from "vitest";

import { createLocalStorageConfiguration } from "./local-storage-config";

const baseEnvironment = {
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ACCESS_KEY_ID: "ZAFELOCAL",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "zafe-local-only-password",
  OBJECT_STORAGE_BUCKET: "zafe-local",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000/publish",
};

describe("local storage configuration", () => {
  it("uses a RustFS-safe local access key default", () => {
    expect(
      createLocalStorageConfiguration({
        ...baseEnvironment,
        OBJECT_STORAGE_ACCESS_KEY_ID: undefined,
      }).accessKeyId,
    ).toBe("ZAFELOCAL");
  });

  it("allows anonymous object reads without granting bucket listing", () => {
    const configuration = createLocalStorageConfiguration(baseEnvironment);
    const policy = JSON.parse(configuration.bucketPolicy) as {
      Statement: { Action: string[]; Resource: string[] }[];
    };

    expect(policy.Statement).toEqual([
      {
        Sid: "PublicPhotoRead",
        Effect: "Allow",
        Principal: "*",
        Action: ["s3:GetObject"],
        Resource: ["arn:aws:s3:::zafe-local/*"],
      },
    ]);
  });

  it("refuses to change storage outside loopback", () => {
    expect(() =>
      createLocalStorageConfiguration({
        ...baseEnvironment,
        OBJECT_STORAGE_ENDPOINT: "https://storage.example.com",
      }),
    ).toThrow("storage:local only supports an HTTP loopback endpoint");
  });

  it("refuses to connect to another local service port", () => {
    expect(() =>
      createLocalStorageConfiguration({
        ...baseEnvironment,
        OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:4568",
      }),
    ).toThrow("storage:local only supports an HTTP loopback endpoint");
  });

  it("rejects bucket names that cannot safely form an S3 resource ARN", () => {
    expect(() =>
      createLocalStorageConfiguration({
        ...baseEnvironment,
        OBJECT_STORAGE_BUCKET: "invalid/bucket",
      }),
    ).toThrow("OBJECT_STORAGE_BUCKET must be a valid S3 bucket name");
  });
});
