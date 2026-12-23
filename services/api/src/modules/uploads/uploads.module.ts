import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { MediaGuardService } from "./media-guard.service";
import { StorageService } from "./storage.service";
import { UploadsController } from "./uploads.controller";

@Module({
  imports: [AuthModule],
  controllers: [UploadsController],
  providers: [MediaGuardService, StorageService],
  exports: [MediaGuardService, StorageService],
})
export class UploadsModule {}
