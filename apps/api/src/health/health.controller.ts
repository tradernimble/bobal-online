import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { HealthResponse } from "@bobal/shared";

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Check API availability" })
  check(): HealthResponse {
    return {
      status: "ok",
      service: "bobal-api",
      timestamp: new Date().toISOString(),
    };
  }
}
