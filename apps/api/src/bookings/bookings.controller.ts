import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { BookingsService } from "./bookings.service";
import { CreateBookingDto } from "./dto/create-booking.dto";

@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}
  @UseGuards(JwtAuthGuard)
  @Post() create(@Body() dto: CreateBookingDto, @Req() req: any) {
    return this.bookings.create(dto, req.user.id);
  }
  @UseGuards(JwtAuthGuard)
  @Get("my-tickets") myTickets(@Req() req: any) { return this.bookings.myTickets(req.user.id); }
}
