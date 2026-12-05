import { Body, Controller, Post } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}
  @Post("booking-confirmation")
  bookingConfirmation(@Body("bookingId") bookingId: string) {
    return this.notifications.sendBookingConfirmation(bookingId);
  }
}
