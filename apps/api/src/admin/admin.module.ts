import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminController } from "./admin.controller";
import { Venue } from "../catalog/entities/venue.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Booking } from "../bookings/entities/booking.entity";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [TypeOrmModule.forFeature([Venue, Show, Showtime, TicketType, Booking]), AuthModule],
  controllers: [AdminController],
})
export class AdminModule {}
