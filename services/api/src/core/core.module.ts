import { Global, Module } from "@nestjs/common";

import { type ApiEnv, parseApiEnv } from "./env";
import { PrismaService } from "./prisma.service";
import { RedisService } from "./redis.service";

export const API_ENV = Symbol("API_ENV");

@Global()
@Module({
  providers: [
    {
      provide: API_ENV,
      useFactory: (): ApiEnv => parseApiEnv(process.env),
    },
    {
      provide: PrismaService,
      inject: [API_ENV],
      useFactory: (env: ApiEnv) => new PrismaService(env),
    },
    {
      provide: RedisService,
      inject: [API_ENV],
      useFactory: (env: ApiEnv) => new RedisService(env),
    },
  ],
  exports: [API_ENV, PrismaService, RedisService],
})
export class CoreModule {}
