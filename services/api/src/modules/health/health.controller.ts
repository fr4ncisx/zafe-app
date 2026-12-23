import { Controller, Get, HttpCode, HttpStatus, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { PrismaService } from "../../core/prisma.service";
import { RedisService } from "../../core/redis.service";

@ApiTags("health")
@Controller("api/health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get("live")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Liveness probe without external dependency I/O" })
  live() {
    return { status: "ok", service: "zafe-api" };
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Check API, PostgreSQL, and Redis health" })
  async check() {
    const [database, redis] = await Promise.all([
      this.prisma.isHealthy(),
      this.redis.isHealthy(),
    ]);
    if (!database || !redis) {
      throw new ServiceUnavailableException({
        title: "Servicio no disponible",
        detail: "Una o más dependencias internas no responden.",
      });
    }
    return { status: "ok", service: "zafe-api", database: "ok", redis: "ok" };
  }
}
