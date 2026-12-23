import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminModule } from "../admin/admin.module";
import { AuthModule } from "../auth/auth.module";
import { Venue } from "../catalog/entities/venue.entity";
import { User } from "../users/entities/user.entity";
import { SuperAdminController } from "./super-admin.controller";
import { SuperAdminService } from "./super-admin.service";

@Module({
  imports: [TypeOrmModule.forFeature([Venue, User]), AdminModule, AuthModule],
  controllers: [SuperAdminController],
  providers: [SuperAdminService],
})
export class SuperAdminModule {}
