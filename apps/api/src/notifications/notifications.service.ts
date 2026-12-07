import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import * as nodemailer from "nodemailer";
import { Booking, BookingStatus } from "../bookings/entities/booking.entity";
import { NotificationChannel, NotificationLog, NotificationStatus } from "./entities/notification-log.entity";
import { buildBookingConfirmationEmail } from "./templates/booking-confirmation.email";

@Injectable()
export class NotificationsService {
  constructor(
    config: ConfigService,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(NotificationLog) private readonly logs: Repository<NotificationLog>,
  ) {}

  async sendBookingConfirmation(bookingId: string) {
    const booking = await this.bookings.findOne({ where: { id: bookingId }, relations: ["showtime", "showtime.show", "showtime.show.venue"] });
    if (!booking) throw new NotFoundException("Booking not found");
    if (booking.status !== BookingStatus.CONFIRMED) throw new BadRequestException("Booking is not confirmed");
    await Promise.all([
      this.sendEmail(booking),
      this.sendWhatsApp(booking),
    ]);
    return { bookingId, status: "accepted" };
  }

  private async getLog(booking: Booking, channel: NotificationChannel) {
    let log = await this.logs.findOne({ where: { bookingId: booking.id, channel } });
    if (!log) log = this.logs.create({ bookingId: booking.id, channel, status: NotificationStatus.PENDING });
    return log;
  }

  private async sendEmail(booking: Booking) {
    const log = await this.getLog(booking, NotificationChannel.EMAIL);
    if (log.status === NotificationStatus.SENT) return log;
    const from = process.env.NOTIFICATION_FROM_EMAIL || "notification@bobal.online";
    if (!booking.attendeeEmail) {
      log.status = NotificationStatus.FAILED;
      log.error = "Missing email address";
      log.fromAddress = from;
      return this.logs.save(log);
    }
    try {
      if (!process.env.SMTP_HOST) throw new Error("SMTP is not configured");
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || process.env.SMTP_PASSWORD } : undefined,
      });
      const show = booking.showtime.show;
      const email = buildBookingConfirmationEmail({
        showTitle: show.title,
        venueName: show.venue.name,
        startsAt: booking.showtime.startsAt,
        ticketReference: booking.ticketReference || "",
        quantity: booking.quantity,
        totalPaise: booking.totalPaise,
        attendeeName: booking.attendeeName,
      });
      const info = await transporter.sendMail({
        from,
        to: booking.attendeeEmail,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
      log.status = NotificationStatus.SENT;
      log.fromAddress = from;
      log.providerMessageId = info.messageId;
      log.error = null;
    } catch (error) {
      log.status = NotificationStatus.FAILED;
      log.fromAddress = from;
      log.error = error instanceof Error ? error.message : "SMTP send failed";
    }
    return this.logs.save(log);
  }

  private async sendWhatsApp(booking: Booking) {
    const log = await this.getLog(booking, NotificationChannel.WHATSAPP);
    if (log.status === NotificationStatus.SENT) return log;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const template = process.env.WHATSAPP_TEMPLATE_NAME;
    if (!token || !phoneId || !template) {
      log.status = NotificationStatus.FAILED;
      log.error = "WhatsApp Cloud API is not configured";
      return this.logs.save(log);
    }
    const show = booking.showtime.show;
    try {
      const response = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: booking.attendeeMobile.replace(/\D/g, ""),
          type: "template",
          template: {
            name: template,
            language: { code: process.env.WHATSAPP_TEMPLATE_LOCALE || "en" },
            components: [{ type: "body", parameters: [
              { type: "text", text: show.title },
              { type: "text", text: show.venue.name },
              { type: "text", text: booking.showtime.startsAt.toISOString() },
              { type: "text", text: booking.ticketReference || "" },
            ] }],
          },
        }),
      });
      const result = await response.json() as any;
      if (!response.ok) throw new Error(result.error?.message || "WhatsApp send failed");
      log.status = NotificationStatus.SENT;
      log.providerMessageId = result.messages?.[0]?.id ?? null;
      log.error = null;
    } catch (error) {
      log.status = NotificationStatus.FAILED;
      log.error = error instanceof Error ? error.message : "WhatsApp send failed";
    }
    return this.logs.save(log);
  }
}
