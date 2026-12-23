import { BadRequestException, NotFoundException } from "@nestjs/common";
import { AdminService } from "./admin.service";
import { BookingStatus } from "../bookings/entities/booking.entity";
import { PaymentStatus } from "../payments/entities/payment.entity";
import { ShowCategory } from "../catalog/entities/show.entity";

function buildService(overrides: {
  showtimes?: Partial<{ find: jest.Mock; save: jest.Mock; create: jest.Mock; findOne: jest.Mock }>;
  tickets?: Partial<{ count: jest.Mock; createQueryBuilder: jest.Mock; save: jest.Mock; create: jest.Mock; findOne: jest.Mock }>;
  shows?: Partial<{ save: jest.Mock; create: jest.Mock; findOne: jest.Mock; delete: jest.Mock }>;
  cities?: Partial<Record<string, jest.Mock>>;
  fees?: Partial<Record<string, jest.Mock>>;
  bookings?: Partial<Record<string, jest.Mock>>;
  venues?: Partial<{ save: jest.Mock; create: jest.Mock; findOne: jest.Mock; find: jest.Mock }>;
} = {}) {
  const showtimes = { find: jest.fn(), save: jest.fn(async (v) => v), create: jest.fn((v) => v), findOne: jest.fn(), ...overrides.showtimes };
  const tickets = {
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
    save: jest.fn(async (v) => v),
    create: jest.fn((v) => v),
    findOne: jest.fn(),
    ...overrides.tickets,
  };
  const shows = {
    save: jest.fn(async (v) => v),
    create: jest.fn((v) => v),
    findOne: jest.fn(),
    delete: jest.fn(),
    ...overrides.shows,
  };
  const venues = {
    save: jest.fn(async (v) => v),
    create: jest.fn((v) => v),
    findOne: jest.fn(),
    find: jest.fn(),
    ...overrides.venues,
  };
  return new AdminService(
    shows as any,
    showtimes as any,
    tickets as any,
    (overrides.cities ?? {}) as any,
    (overrides.fees ?? {}) as any,
    (overrides.bookings ?? {}) as any,
    venues as any,
  );
}

function bookingQueryBuilder(rows: unknown[]) {
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoinAndMapOne: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn(async () => rows),
  };
  return qb;
}

describe("AdminService publish gate", () => {
  it("rejects publish when there are no active showtimes", async () => {
    const service = buildService({
      showtimes: { find: jest.fn(async () => []) },
    });
    await expect(service.assertShowPublishable("show-1")).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.assertShowPublishable("show-1")).rejects.toThrow(/active showtime/);
  });

  it("rejects publish when showtimes exist but no inventory ticket types", async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn(async () => 0),
    };
    const service = buildService({
      showtimes: { find: jest.fn(async () => [{ id: "st-1" }]) },
      tickets: { createQueryBuilder: jest.fn(() => qb) },
    });
    await expect(service.assertShowPublishable("show-1")).rejects.toThrow(/ticket type with inventory/);
  });

  it("allows publish when active showtime + inventory ticket type exist", async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn(async () => 1),
    };
    const service = buildService({
      showtimes: { find: jest.fn(async () => [{ id: "st-1" }]) },
      tickets: { createQueryBuilder: jest.fn(() => qb) },
    });
    await expect(service.assertShowPublishable("show-1")).resolves.toBeUndefined();
  });

  it("gates createShow when published true and rolls back the row", async () => {
    const deleteFn = jest.fn();
    const service = buildService({
      shows: {
        create: jest.fn((v) => v),
        save: jest.fn(async (v) => ({ ...v, id: "new-show" })),
        delete: deleteFn,
      },
      showtimes: { find: jest.fn(async () => []) },
    });
    await expect(
      service.createShow({
        title: "x",
        category: ShowCategory.THEATRES,
        venueId: "11111111-1111-1111-1111-111111111111",
        published: true,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(deleteFn).toHaveBeenCalledWith("new-show");
  });

  it("allows updateShow unpublish without completeness check", async () => {
    const showtimesFind = jest.fn();
    const service = buildService({
      shows: {
        findOne: jest.fn(async () => ({ id: "s1", published: true, title: "A" })),
        save: jest.fn(async (v) => v),
      },
      showtimes: { find: showtimesFind },
    });
    await expect(service.updateShow("s1", { published: false })).resolves.toMatchObject({ published: false });
    expect(showtimesFind).not.toHaveBeenCalled();
  });

  it("gates updateShow when setting published true", async () => {
    const service = buildService({
      shows: {
        findOne: jest.fn(async () => ({ id: "s1", published: false, title: "A" })),
        save: jest.fn(async (v) => v),
      },
      showtimes: { find: jest.fn(async () => []) },
    });
    await expect(service.updateShow("s1", { published: true })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("throws NotFoundException for missing show on update", async () => {
    const service = buildService({
      shows: { findOne: jest.fn(async () => null) },
    });
    await expect(service.updateShow("missing", { title: "x" })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("keeps only stored image paths and uses the first as the card image", async () => {
    const service = buildService({
      shows: {
        findOne: jest.fn(async () => ({
          id: "s1",
          published: false,
          title: "A",
          mediaUrl: "/uploads/a.jpg",
          mediaUrls: ["/uploads/a.jpg", "/uploads/b.jpg"],
        })),
        save: jest.fn(async (value) => value),
      },
    });
    const result = await service.updateShow("s1", {
      mediaUrls: ["/uploads/b.jpg", "https://example.com/remote.jpg"],
    });
    expect(result.mediaUrls).toEqual(["/uploads/b.jpg"]);
    expect(result.mediaUrl).toBe("/uploads/b.jpg");
  });
});

describe("AdminService soft-deactivate via active", () => {
  it("PATCH-equivalent updateVenue sets active false without wiping other fields", async () => {
    const current = {
      id: "v1",
      name: "Mandap",
      address: "Unit-1",
      cityId: "c1",
      active: true,
    };
    const save = jest.fn(async (v) => v);
    const service = buildService({
      venues: {
        findOne: jest.fn(async () => current),
        save,
      },
    });
    const result = await service.updateVenue("v1", { active: false });
    expect(result).toMatchObject({
      id: "v1",
      name: "Mandap",
      address: "Unit-1",
      cityId: "c1",
      active: false,
    });
  });

  it("reactivates venue with active true", async () => {
    const service = buildService({
      venues: {
        findOne: jest.fn(async () => ({ id: "v1", name: "Mandap", active: false })),
        save: jest.fn(async (v) => v),
      },
    });
    await expect(service.updateVenue("v1", { active: true })).resolves.toMatchObject({ active: true });
  });

  it("soft-deactivates showtime via active false", async () => {
    const service = buildService({
      showtimes: {
        findOne: jest.fn(async () => ({
          id: "st1",
          showId: "s1",
          startsAt: new Date("2026-12-20T18:30:00.000Z"),
          endsAt: null,
          active: true,
        })),
        save: jest.fn(async (v) => v),
      },
    });
    await expect(service.updateShowtime("st1", { active: false })).resolves.toMatchObject({ active: false });
  });

  it("soft-deactivates ticket type via active false", async () => {
    const service = buildService({
      tickets: {
        findOne: jest.fn(async () => ({
          id: "tt1",
          showtimeId: "st1",
          name: "Standard",
          pricePaise: "50000",
          inventory: 10,
          remaining: 8,
          active: true,
        })),
        save: jest.fn(async (v) => v),
      },
    });
    await expect(service.updateTicketType("tt1", { active: false })).resolves.toMatchObject({
      active: false,
      inventory: 10,
      remaining: 8,
      name: "Standard",
    });
  });

  it("throws NotFoundException when venue missing on soft-deactivate", async () => {
    const service = buildService({
      venues: { findOne: jest.fn(async () => null) },
    });
    await expect(service.updateVenue("missing", { active: false })).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("AdminService ticket type create/update", () => {
  it("stores pricePaise as string and initializes remaining from inventory", async () => {
    const create = jest.fn((v) => v);
    const save = jest.fn(async (v) => ({ id: "tt1", ...v }));
    const service = buildService({ tickets: { create, save } });
    const result = await service.createTicketType({
      showtimeId: "11111111-1111-1111-1111-111111111111",
      name: "VIP",
      pricePaise: 75000,
      inventory: 20,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        pricePaise: "75000",
        inventory: 20,
        remaining: 20,
        active: true,
      }),
    );
    expect(result.pricePaise).toBe("75000");
  });

  it("adjusts remaining when inventory changes", async () => {
    const service = buildService({
      tickets: {
        findOne: jest.fn(async () => ({
          id: "tt1",
          inventory: 10,
          remaining: 7,
          pricePaise: "100",
          name: "A",
          showtimeId: "st1",
          active: true,
        })),
        save: jest.fn(async (v) => v),
      },
    });
    // 3 sold; new inventory 5 → remaining 2
    await expect(service.updateTicketType("tt1", { inventory: 5 })).resolves.toMatchObject({
      inventory: 5,
      remaining: 2,
    });
  });
});

describe("AdminService fee settings", () => {
  it("creates fee setting when none exist", async () => {
    const fees = {
      findOne: jest.fn(async () => null),
      find: jest.fn(async () => []),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ id: "fee-1", ...v })),
      createQueryBuilder: jest.fn(),
    };
    const service = buildService({ fees: fees as any });
    const result = await service.upsertFeeSetting({ platformFeePaise: 4900, gstBasisPoints: 1800 });
    expect(result).toMatchObject({ platformFeePaise: 4900, gstBasisPoints: 1800, active: true });
  });
});

describe("AdminService listVenues", () => {
  it("returns only active venues with city fields sorted by name", async () => {
    const city = { id: "c1", name: "Bhubaneswar", slug: "bhubaneswar", active: true };
    const find = jest.fn(async () => [
      {
        id: "v1",
        name: "Rabindra Mandap",
        address: "Unit-1, Bhubaneswar",
        cityId: "c1",
        active: true,
        city,
      },
    ]);
    const service = buildService({ venues: { find } });
    await expect(service.listVenues()).resolves.toEqual([
      {
        id: "v1",
        name: "Rabindra Mandap",
        address: "Unit-1, Bhubaneswar",
        cityId: "c1",
        active: true,
        city: { id: "c1", name: "Bhubaneswar", slug: "bhubaneswar", active: true },
      },
    ]);
    expect(find).toHaveBeenCalledWith({
      where: { active: true },
      relations: ["city"],
      order: { name: "ASC" },
    });
  });
});

describe("AdminService cities", () => {
  it("upserts city by slug", async () => {
    const existing = { id: "c1", name: "Old", slug: "bhubaneswar", active: true };
    const cities = {
      findOne: jest.fn(async () => existing),
      save: jest.fn(async (v) => v),
      create: jest.fn((v) => v),
    };
    const service = buildService({ cities: cities as any });
    const result = await service.createCity({ name: "Bhubaneswar", slug: "bhubaneswar" });
    expect(result.name).toBe("Bhubaneswar");
    expect(cities.create).not.toHaveBeenCalled();
  });
});

describe("AdminService listBookings payment + confirmation", () => {
  it("includes confirmationStatus and payment summary when payment exists", async () => {
    const qb = bookingQueryBuilder([
      {
        id: "b1",
        status: BookingStatus.CONFIRMED,
        attendeeName: "Ada",
        payment: {
          id: "pay-1",
          status: PaymentStatus.CAPTURED,
          amountPaise: "14900",
          providerOrderId: "order_1",
          providerPaymentId: "pay_rzp_1",
          signature: "secret-should-not-leak",
        },
      },
    ]);
    const service = buildService({
      bookings: { createQueryBuilder: jest.fn(() => qb) } as any,
    });

    const result = await service.listBookings({});

    expect(qb.leftJoinAndMapOne).toHaveBeenCalled();
    expect(result.bookings).toHaveLength(1);
    expect(result.bookings[0]).toMatchObject({
      id: "b1",
      status: BookingStatus.CONFIRMED,
      confirmationStatus: BookingStatus.CONFIRMED,
      payment: {
        id: "pay-1",
        status: PaymentStatus.CAPTURED,
        amountPaise: "14900",
        providerOrderId: "order_1",
        providerPaymentId: "pay_rzp_1",
      },
    });
    expect(result.bookings[0].payment).not.toHaveProperty("signature");
  });

  it("returns null payment when booking has no payment row", async () => {
    const qb = bookingQueryBuilder([
      {
        id: "b2",
        status: BookingStatus.PENDING,
        attendeeName: "Bob",
        payment: null,
      },
    ]);
    const service = buildService({
      bookings: { createQueryBuilder: jest.fn(() => qb) } as any,
    });

    const result = await service.listBookings({ showId: "show-1" });

    expect(result.bookings[0]).toMatchObject({
      id: "b2",
      status: BookingStatus.PENDING,
      confirmationStatus: BookingStatus.PENDING,
      payment: null,
    });
    expect(qb.andWhere).toHaveBeenCalledWith("show.id = :showId", { showId: "show-1" });
  });

  it("rejects invalid from date", async () => {
    const qb = bookingQueryBuilder([]);
    const service = buildService({
      bookings: { createQueryBuilder: jest.fn(() => qb) } as any,
    });
    await expect(service.listBookings({ from: "not-a-date" })).rejects.toBeInstanceOf(BadRequestException);
  });
});
