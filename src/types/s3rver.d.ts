/**
 * Minimal typings for `s3rver`, which ships no declaration file. Only the
 * surface used by the local development storage server.
 */
declare module "s3rver" {
  interface S3rverOptions {
    address?: string;
    port?: number;
    silent?: boolean;
    directory?: string;
    key?: string;
    secret?: string;
    configureBuckets?: { name: string; configs?: unknown[] }[];
  }

  class S3rver {
    constructor(options?: S3rverOptions);
    /** Starts the HTTP server and resolves with its address. */
    run(): Promise<{ address: string; port: number; family: string }>;
    close(callback?: () => void): void;
  }

  export = S3rver;
}
