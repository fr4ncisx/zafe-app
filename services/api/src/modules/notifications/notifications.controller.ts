import { Controller, HttpException, HttpStatus, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("notifications")
@Controller("api/notifications")
export class NotificationsController {
  @Post()
  @ApiOperation({ summary: "Email alerts endpoint (not implemented)" })
  create(): never {
    throw new HttpException(
      { title: "Not Implemented", detail: "Email alerts are not supported." },
      HttpStatus.NOT_IMPLEMENTED,
    );
  }
}
