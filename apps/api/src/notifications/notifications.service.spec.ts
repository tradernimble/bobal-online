import { BadRequestException, NotFoundException } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";

describe("NotificationsService", () => {
  it("rejects unknown booking", async () => {
    const service = new NotificationsService({} as any, { findOne: jest.fn(async () => null) } as any, {} as any);
    await expect(service.sendBookingConfirmation("missing")).rejects.toBeInstanceOf(NotFoundException);
  });
  it("rejects unconfirmed booking", async () => {
    const service = new NotificationsService({} as any,
      { findOne: jest.fn(async () => ({ id: "b1", status: "pending_payment" })) } as any, {} as any);
    await expect(service.sendBookingConfirmation("b1")).rejects.toBeInstanceOf(BadRequestException);
  });
});
