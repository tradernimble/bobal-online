import { Body, Controller, Headers, Param, Post, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { PaymentsService } from "./payments.service";

@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}
  @UseGuards(JwtAuthGuard)
  @Post("bookings/:bookingId/order")
  order(@Param("bookingId") bookingId: string, @Req() req: any) { return this.payments.createOrder(bookingId, req.user.id); }
  @UseGuards(JwtAuthGuard)
  @Post("verify")
  verify(@Body() body: { bookingId: string; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }, @Req() req: any) {
    return this.payments.verify(body, req.user.id);
  }
  @Post("webhook")
  webhook(@Headers("x-razorpay-signature") signature: string, @Body() body: any, @Req() req: any) {
    return this.payments.webhook(signature, body, req.rawBody);
  }
}
