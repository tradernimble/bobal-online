import { BadRequestException, Inject, Injectable, NotFoundException, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { createHmac } from "node:crypto";
import { Repository } from "typeorm";
import { Booking, BookingStatus } from "../bookings/entities/booking.entity";
import { Payment, PaymentStatus } from "./entities/payment.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class PaymentsService {
  private razorpay: any | null;
  constructor(
    config: ConfigService,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    private readonly notifications: NotificationsService,
  ) {
    const keyId = config.get("RAZORPAY_KEY_ID");
    const keySecret = config.get("RAZORPAY_KEY_SECRET");
    const RazorpayCtor = require("razorpay").default ?? require("razorpay");
    this.razorpay = keyId && keySecret ? new RazorpayCtor({ key_id: keyId, key_secret: keySecret }) : null;
  }

  async createOrder(bookingId: string, userId: string) {
    const booking = await this.bookings.findOne({ where: { id: bookingId }, relations: ["user"] });
    if (!booking || booking.status !== BookingStatus.PENDING) throw new BadRequestException("Booking is not pending");
    if (booking.userId && booking.userId !== userId) throw new BadRequestException("Booking belongs to another user");
    if (booking.holdExpiresAt.getTime() < Date.now()) throw new BadRequestException("Booking hold has expired");
    let existing = await this.payments.findOne({ where: { bookingId } });
    if (existing?.providerOrderId) return { keyId: process.env.RAZORPAY_KEY_ID, orderId: existing.providerOrderId, amount: Number(existing.amountPaise), currency: "INR" };
    if (!this.razorpay) throw new BadRequestException("Razorpay is not configured");
    const order = await this.razorpay.orders.create({ amount: Number(booking.totalPaise), currency: "INR", receipt: booking.id });
    existing ??= this.payments.create({ bookingId, amountPaise: booking.totalPaise });
    existing.providerOrderId = order.id;
    existing.amountPaise = booking.totalPaise;
    await this.payments.save(existing);
    return { keyId: process.env.RAZORPAY_KEY_ID, orderId: order.id, amount: Number(booking.totalPaise), currency: "INR" };
  }

  async verify(body: { bookingId: string; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }, userId?: string) {
    const booking = await this.bookings.findOne({ where: { id: body.bookingId } });
    if (!booking) throw new NotFoundException("Booking not found");
    if (booking.userId && userId && booking.userId !== userId) throw new BadRequestException("Booking belongs to another user");
    const payment = await this.payments.findOne({ where: { bookingId: booking.id } });
    if (!payment?.providerOrderId || payment.providerOrderId !== body.razorpay_order_id) throw new BadRequestException("Invalid payment order");
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) throw new BadRequestException("Razorpay is not configured");
    const expected = createHmac("sha256", secret).update(`${body.razorpay_order_id}|${body.razorpay_payment_id}`).digest("hex");
    if (expected !== body.razorpay_signature) throw new BadRequestException("Invalid payment signature");
    await this.confirmPayment(booking, payment, body.razorpay_payment_id);
    return this.bookings.findOne({ where: { id: booking.id } });
  }

  async confirmPayment(booking: Booking, payment: Payment, paymentId: string) {
    if (booking.status === BookingStatus.CONFIRMED) return;
    booking.status = BookingStatus.CONFIRMED;
    booking.ticketReference ??= `BOBAL-${booking.id.slice(0, 8).toUpperCase()}`;
    payment.providerPaymentId = paymentId;
    payment.status = PaymentStatus.CAPTURED;
    await this.bookings.save(booking);
    await this.payments.save(payment);
    void Promise.resolve(this.notifications.sendBookingConfirmation(booking.id)).catch(() => undefined);
  }

  async webhook(signature: string | undefined, body: any, rawBody?: Buffer) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new BadRequestException("Webhook secret is not configured");
    const payload = rawBody?.toString("utf8") ?? JSON.stringify(body);
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    if (!signature || signature !== expected) throw new BadRequestException("Invalid webhook signature");
    const event = body.event;
    const entity = body.payload?.payment?.entity;
    if (!entity?.order_id) return { received: true };
    const payment = await this.payments.findOne({ where: { providerOrderId: entity.order_id } });
    if (!payment) return { received: true };
    const booking = await this.bookings.findOne({ where: { id: payment.bookingId } });
    if (!booking) return { received: true };
    if (event === "payment.captured") await this.confirmPayment(booking, payment, entity.id);
    if (event === "payment.failed" && booking.status === BookingStatus.PENDING) {
      booking.status = BookingStatus.FAILED;
      payment.status = PaymentStatus.FAILED;
      await this.bookings.save(booking);
      await this.payments.save(payment);
      await this.bookings.manager.increment(TicketType, { id: booking.ticketTypeId }, "remaining", booking.quantity);
    }
    return { received: true };
  }
}
