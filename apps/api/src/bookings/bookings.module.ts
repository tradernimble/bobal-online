import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BookingsController } from "./bookings.controller";
import { BookingsService } from "./bookings.service";
import { Booking } from "./entities/booking.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [TypeOrmModule.forFeature([Booking, TicketType, Showtime, FeeSetting]), AuthModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService, TypeOrmModule],
})
export class BookingsModule {}
