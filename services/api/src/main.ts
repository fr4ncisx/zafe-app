import "reflect-metadata";

import fastifyCookie from "@fastify/cookie";
import fastifyHelmet from "@fastify/helmet";
import fastifyMultipart from "@fastify/multipart";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

import { AppModule } from "./app.module";
import { API_ENV } from "./core/core.module";
import type { ApiEnv } from "./core/env";

export async function createApiApp(): Promise<NestFastifyApplication> {
  const adapter = new FastifyAdapter({
    logger: {
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.headers['x-delete-token']",
        "req.headers['x-media-guard-token']",
      ],
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter);
  await app.register(fastifyHelmet, { contentSecurityPolicy: false });
  await app.register(fastifyCookie);
  await app.register(fastifyMultipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

  const fastify = app.getHttpAdapter().getInstance();
  fastify.addContentTypeParser(
    ["image/jpeg", "image/png", "image/webp", "image/avif", "application/octet-stream"],
    { parseAs: "buffer", bodyLimit: 5 * 1024 * 1024 },
    (_req, body, done) => {
      done(null, body);
    },
  );

  const env = app.get<ApiEnv>(API_ENV);
  if (env.NODE_ENV !== "production" || env.ENABLE_API_DOCS === "true") {
    const config = new DocumentBuilder()
      .setTitle("Zafe API")
      .setDescription("NestJS + Fastify backend API for Zafe")
      .setVersion("0.1.0")
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("docs", app, document, { jsonDocumentUrl: "api/openapi" });
  }

  app.enableShutdownHooks();
  return app;
}

if (import.meta.main) {
  const app = await createApiApp();
  const env = app.get<ApiEnv>(API_ENV);
  await app.listen(env.API_PORT, env.API_HOST);
}
