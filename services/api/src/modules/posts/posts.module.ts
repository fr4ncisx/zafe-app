import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { ListingsModule } from "../listings/listings.module";
import { PostsController } from "./posts.controller";
import { PostsService } from "./posts.service";

@Module({
  imports: [AuthModule, ListingsModule],
  controllers: [PostsController],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
