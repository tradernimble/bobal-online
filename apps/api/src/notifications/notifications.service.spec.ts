import { BadRequestException, NotFoundException } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import { NotificationsService } from "./notifications.service";
import { BookingStatus } from "../bookings/entities/booking.entity";
import { NotificationChannel, NotificationStatus } from "./entities/notification-log.entity";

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

  it("sends HTML + text confirmation and does not include raw paise", async () => {
    const booking = {
      id: "b1",
      status: BookingStatus.CONFIRMED,
      attendeeEmail: "fan@example.com",
      attendeeName: "Fan",
      attendeeMobile: "9999999999",
      ticketReference: "BOB-1",
      quantity: 2,
      totalPaise: "49900",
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
    };
    expect(payload).toBeDefined();
    expect(payload.from).toBe("notification@bobal.online");
    expect(payload.to).toBe("fan@example.com");
    expect(payload.subject).toContain("BOB-1");
    expect(payload.text).toContain("Hamlet");
    expect(payload.text).toMatch(/Amount paid:.*₹/);
    expect(payload.text).not.toMatch(/paise/i);
    expect(payload.html).toContain("Hamlet");
    expect(payload.html).toContain("#014142");
    expect(payload.html).toMatch(/₹/);
  });
});
