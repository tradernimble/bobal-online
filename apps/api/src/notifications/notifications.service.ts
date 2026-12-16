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
    const booking = await this.bookings.findOne({
      where: { id: bookingId },
      relations: ["showtime", "showtime.show", "showtime.show.venue", "ticketType"],
    });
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
      const email = await buildBookingConfirmationEmail({
        showTitle: show.title,
        venueName: show.venue.name,
        startsAt: booking.showtime.startsAt,
        ticketReference: booking.ticketReference || "",
        ticketTypeName: booking.ticketType?.name,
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
        attachments: email.attachments,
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
      // Normalize phone: prefix 91 for 10-digit Indian mobiles
      const rawDigits = booking.attendeeMobile.replace(/\D/g, "");
      const toPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;

      // Format datetime as "DD MMM YYYY, hh:mm AM/PM" using built-in JS
      const startsAt = booking.showtime.startsAt;
      const formattedDatetime = startsAt.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      }).replace(",", "").replace(/(\d{2}) (\w{3}) (\d{4})/, "$1 $2 $3,");

      // QR code image URL for ticket reference
      const qrData = encodeURIComponent(booking.ticketReference || "");
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${qrData}`;

      const response = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: toPhone,
          type: "template",
          template: {
            name: template,
            language: { code: process.env.WHATSAPP_TEMPLATE_LOCALE || "en" },
            components: [
              {
                type: "header",
                parameters: [{ type: "image", image: { link: qrUrl } }],
              },
              {
                type: "body",
                parameters: [
                  { type: "text", parameter_name: "customer_name", text: booking.attendeeName || "" },
                  { type: "text", parameter_name: "event_name", text: show.title },
                  { type: "text", parameter_name: "booking_id", text: booking.ticketReference || "" },
                  { type: "text", parameter_name: "event_datetime", text: formattedDatetime },
                  { type: "text", parameter_name: "ticket_count", text: booking.quantity.toString() },
                ],
              },
            ],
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
