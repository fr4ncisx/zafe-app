import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import { type GeocodeQuery, GeocodeService, geocodeQuerySchema } from "./geocode.service";

@ApiTags("geocode")
@Controller("api/geocode")
export class GeocodeController {
  constructor(private readonly geocodeService: GeocodeService) {}

  @Get()
  @ApiOperation({ summary: "Search street addresses with Redis cache and host allowlist" })
  search(@Query(new ZodValidationPipe(geocodeQuerySchema)) query: GeocodeQuery) {
    return this.geocodeService.search(query.q);
  }
}
