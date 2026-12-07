import { BookingsService } from "./bookings.service";
import { Booking } from "./entities/booking.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";

describe("BookingsService customer total", () => {
  it("charges ticket price times quantity with zero platform fee and zero GST", async () => {
    const ticket = {
      id: "tt-1",
      showtimeId: "st-1",
      active: true,
      remaining: 10,
      pricePaise: "25000",
    };
    const ticketQuery = {
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn(async () => ticket),
    };
    const created: Record<string, unknown>[] = [];
    const manager = {
      getRepository: (entity: unknown) => {
        if (entity === TicketType) {
          return { createQueryBuilder: () => ticketQuery };
        }
        if (entity === Showtime) {
          return { findOne: jest.fn(async () => ({ id: "st-1", active: true })) };
        }
        if (entity === Booking) {
          return { create: (value: Record<string, unknown>) => value };
        }
        throw new Error(`fee settings must not change the customer total (${String(entity)})`);
      },
      save: jest.fn(async (value: Record<string, unknown>) => {
        created.push(value);
        return value;
      }),
    };
    const dataSource = {
      transaction: (work: (trx: typeof manager) => Promise<unknown>) => work(manager),
    };
    const service = new BookingsService(dataSource as never, {} as never);

    const booking = await service.create({
      showtimeId: "st-1",
      ticketTypeId: "tt-1",
      quantity: 2,
      attendeeName: "Asha",
      attendeeMobile: "9000000000",
    });

    expect(booking.ticketTotalPaise).toBe("50000");
    expect(booking.platformFeePaise).toBe(0);
    expect(booking.gstPaise).toBe(0);
    expect(booking.totalPaise).toBe("50000");
    expect(Number(booking.totalPaise)).toBe(Number(ticket.pricePaise) * 2);
    expect(Number(booking.platformFeePaise)).toBe(0);
    expect(Number(booking.gstPaise)).toBe(0);
    expect(created.some((row) => row.totalPaise === "50000" && row.platformFeePaise === 0 && row.gstPaise === 0)).toBe(true);
  });
});
