import { BadRequestException, NotFoundException } from "@nestjs/common";
import { formatShowtime, ticketQrText } from "@bobal/shared/ticket-qr";
import * as nodemailer from "nodemailer";
import { toBuffer } from "qrcode";
import { NotificationsService } from "./notifications.service";
import { BookingStatus } from "../bookings/entities/booking.entity";
import { NotificationChannel, NotificationStatus } from "./entities/notification-log.entity";
import { formatShowDateTime, TICKET_QR_CID, TICKET_QR_PNG_OPTIONS } from "./templates/booking-confirmation.email";

jest.mock("nodemailer");

describe("NotificationsService", () => {
  const sendMail = jest.fn(async (_opts: Record<string, unknown>) => ({ messageId: "msg-1" }));

  beforeEach(() => {
    jest.resetAllMocks();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.NOTIFICATION_FROM_EMAIL = "notification@bobal.online";
    delete process.env.WHATSAPP_ACCESS_TOKEN;
  });

  it("rejects unknown booking", async () => {
    const service = new NotificationsService({} as any, { findOne: jest.fn(async () => null) } as any, {} as any);
    await expect(service.sendBookingConfirmation("missing")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects unconfirmed booking", async () => {
    const service = new NotificationsService({} as any,
      { findOne: jest.fn(async () => ({ id: "b1", status: "pending_payment" })) } as any, {} as any);
    await expect(service.sendBookingConfirmation("b1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("sends HTML + text confirmation with a ticket QR and does not include raw paise", async () => {
    const booking = {
      id: "b1",
      status: BookingStatus.CONFIRMED,
      attendeeEmail: "fan@example.com",
      attendeeName: "Fan",
      attendeeMobile: "9999999999",
      ticketReference: "BOB-1",
      quantity: 2,
      totalPaise: "49900",
      ticketType: { name: "Stalls" },
      showtime: {
        startsAt: new Date("2026-12-20T14:30:00+05:30"),
        show: { title: "Hamlet", venue: { name: "Ranga Shankara" } },
      },
    };
    const emailLog = {
      bookingId: "b1",
      channel: NotificationChannel.EMAIL,
      status: NotificationStatus.PENDING,
    };
    const waLog = {
      bookingId: "b1",
      channel: NotificationChannel.WHATSAPP,
      status: NotificationStatus.PENDING,
    };
    const logs = {
      findOne: jest.fn(async ({ where }: { where: { channel: NotificationChannel } }) =>
        where.channel === NotificationChannel.EMAIL ? emailLog : waLog),
      create: jest.fn((row: unknown) => row),
      save: jest.fn(async (row: unknown) => row),
    };
    const service = new NotificationsService(
      {} as any,
      { findOne: jest.fn(async () => booking) } as any,
      logs as any,
    );

    await service.sendBookingConfirmation("b1");

    expect(sendMail).toHaveBeenCalledTimes(1);
    const payload = sendMail.mock.calls[0]?.[0] as {
      from: string;
      to: string;
      subject: string;
      text: string;
      html: string;
      attachments: Array<{ filename: string; content: Buffer; cid: string; contentType: string; contentDisposition: string }>;
    };
    expect(payload).toBeDefined();
    const when = formatShowDateTime(booking.showtime.startsAt);
    expect(payload.from).toBe("notification@bobal.online");
    expect(payload.to).toBe("fan@example.com");
    expect(payload.subject).toContain("BOB-1");
    expect(payload.text).toContain("Show: Hamlet");
    expect(payload.text).toContain("Venue: Ranga Shankara");
    expect(payload.text).toContain(`Date/time: ${when}`);
    expect(payload.text).toContain("Ticket reference: BOB-1");
    expect(payload.text).toContain("Quantity: 2");
    expect(payload.text).toMatch(/Amount paid:.*₹/);
    expect(payload.text).not.toMatch(/paise/i);
    expect(payload.html).toContain("Hamlet");
    expect(payload.html).toContain("Ranga Shankara");
    expect(payload.html).toContain(when);
    expect(payload.html).toContain("BOB-1");
    expect(payload.html).toMatch(/Quantity[\s\S]{0,500}>\s*2\s*</);
    expect(payload.html).toContain("#014142");
    expect(payload.html).toMatch(/₹/);
    expect(payload.html).toContain(`src="cid:${TICKET_QR_CID}"`);
    expect(payload.html).not.toContain("data:image");

    const qr = payload.attachments[0];
    expect(qr?.cid).toBe(TICKET_QR_CID);
    expect(qr?.contentType).toBe("image/png");
    expect(qr?.contentDisposition).toBe("inline");
    const showtime = booking.showtime.startsAt.toISOString();
    const customerPayload = ticketQrText({
      ticketReference: booking.ticketReference,
      show: booking.showtime.show.title,
      ticket: booking.ticketType.name,
      quantity: String(booking.quantity),
      venue: booking.showtime.show.venue.name,
      showtime,
    });
    expect(customerPayload).toBe([
      "Bobal ticket",
      "BOB-1",
      "Hamlet",
      "Stalls x 2",
      "Ranga Shankara",
      formatShowtime(showtime),
    ].join("\n"));
    const expected = await toBuffer(customerPayload, TICKET_QR_PNG_OPTIONS);
    const referenceOnly = await toBuffer("BOB-1", TICKET_QR_PNG_OPTIONS);
    const bookingIdQr = await toBuffer(booking.id, TICKET_QR_PNG_OPTIONS);
    expect(qr?.content.equals(expected)).toBe(true);
    expect(qr?.content.equals(referenceOnly)).toBe(false);
    expect(qr?.content.equals(bookingIdQr)).toBe(false);
  });
});
