import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { CoreModule } from "./core/core.module";
import { ProblemDetailsFilter } from "./core/problem.filter";
import { AuthModule } from "./modules/auth/auth.module";
import { GeocodeModule } from "./modules/geocode/geocode.module";
import { HealthModule } from "./modules/health/health.module";
import { ListingsModule } from "./modules/listings/listings.module";
import { ModerationModule } from "./modules/moderation/moderation.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { PostsModule } from "./modules/posts/posts.module";
import { StreamModule } from "./modules/stream/stream.module";
import { UploadsModule } from "./modules/uploads/uploads.module";

@Module({
  imports: [
    CoreModule,
    HealthModule,
    AuthModule,
    ListingsModule,
    ModerationModule,
    NotificationsModule,
    PostsModule,
    UploadsModule,
    GeocodeModule,
    StreamModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: ProblemDetailsFilter,
    },
  ],
})
export class AppModule {}
