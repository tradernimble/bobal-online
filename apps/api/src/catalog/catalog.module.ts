import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { City } from "./entities/city.entity";
import { Venue } from "./entities/venue.entity";
import { Show } from "./entities/show.entity";
import { Showtime } from "./entities/showtime.entity";
import { TicketType } from "./entities/ticket-type.entity";
import { FeeSetting } from "./entities/fee-setting.entity";

@Module({
  imports: [TypeOrmModule.forFeature([City, Venue, Show, Showtime, TicketType, FeeSetting])],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService, TypeOrmModule],
})
export class CatalogModule {}
