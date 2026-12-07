import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { Venue } from "../catalog/entities/venue.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Booking } from "../bookings/entities/booking.entity";
import { Payment } from "../payments/entities/payment.entity";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Venue, Show, Showtime, TicketType, City, FeeSetting, Booking, Payment]),
    AuthModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
