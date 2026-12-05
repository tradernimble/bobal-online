import { BadRequestException } from "@nestjs/common";
import { createHmac } from "node:crypto";
import { PaymentsService } from "./payments.service";

describe("PaymentsService signature", () => {
  it("rejects payment verification for a different user", async () => {
    process.env.RAZORPAY_KEY_SECRET = "test-secret";
    const booking = { id: "b1", userId: "owner-1", status: "pending_payment" } as any;
    const payment = { bookingId: "b1", providerOrderId: "order_1" } as any;
    const service = new PaymentsService(
      { get: () => "test-secret" } as any,
      { findOne: jest.fn(async () => booking) } as any,
      { findOne: jest.fn(async () => payment), save: jest.fn() } as any,
      { sendBookingConfirmation: jest.fn() } as any,
    );
    await expect(service.verify({
      bookingId: "b1",
      razorpay_order_id: "order_1",
      razorpay_payment_id: "pay_1",
      razorpay_signature: "anything",
    }, "other-user")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects invalid signature", async () => {
    process.env.RAZORPAY_KEY_SECRET = "test-secret";
    const booking = { id: "b1", status: "pending_payment" } as any;
    const payment = { bookingId: "b1", providerOrderId: "order_1" } as any;
    const service = new PaymentsService({ get: (key: string) => key === "RAZORPAY_KEY_ID" ? "key" : "test-secret" } as any,
      { findOne: jest.fn(async () => booking) } as any,
      { findOne: jest.fn(async () => payment), save: jest.fn() } as any,
      { sendBookingConfirmation: jest.fn() } as any);
    await expect(service.verify({ bookingId: "b1", razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: "bad" }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it("accepts valid HMAC signature", async () => {
    process.env.RAZORPAY_KEY_SECRET = "test-secret";
    const booking = { id: "b1", status: "pending_payment", ticketReference: null } as any;
    const payment = { bookingId: "b1", providerOrderId: "order_1" } as any;
    const sig = createHmac("sha256", "test-secret").update("order_1|pay_1").digest("hex");
    const bookings = { findOne: jest.fn(async () => booking), save: jest.fn(async (value) => value) } as any;
    const payments = { findOne: jest.fn(async () => payment), save: jest.fn(async (value) => value) } as any;
    const service = new PaymentsService({ get: () => "test-secret" } as any, bookings, payments,
      { sendBookingConfirmation: jest.fn() } as any);
    await expect(service.verify({ bookingId: "b1", razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: sig }))
      .resolves.toBeDefined();
  });
});
