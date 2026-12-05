import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { NotificationLog } from "./entities/notification-log.entity";
import { Booking } from "../bookings/entities/booking.entity";

@Module({
  imports: [TypeOrmModule.forFeature([NotificationLog, Booking])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
