import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule, JwtService } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import * as request from "supertest";
import { AdminCapabilityGuard } from "../auth/admin-capability.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { JwtStrategy } from "../auth/jwt.strategy";
import { RolesGuard } from "../auth/roles.guard";
import { Booking } from "../bookings/entities/booking.entity";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Show, ShowCategory } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { Payment } from "../payments/entities/payment.entity";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";

const JWT_SECRET = "test-jwt-secret";
const CITY_ID = "11111111-1111-4111-8111-111111111111";
const ACTIVE_VENUE_ID = "22222222-2222-4222-8222-222222222222";
const INACTIVE_VENUE_ID = "33333333-3333-4333-8333-333333333333";
const EXISTING_SHOW_ID = "44444444-4444-4444-8444-444444444444";
const EXISTING_SHOWTIME_ID = "55555555-5555-4555-8555-555555555555";
const EXISTING_TICKET_ID = "66666666-6666-4666-8666-666666666666";
const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const VENDOR_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CUSTOMER_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SUPER_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

type CityRow = { id: string; name: string; slug: string; active: boolean };
type VenueRow = {
  id: string;
  name: string;
  address: string | null;
  cityId: string;
  active: boolean;
  city: CityRow;
};
type ShowRow = {
  id: string;
  title: string;
  category: ShowCategory;
  description: string | null;
  mediaUrl: string | null;
  mediaUrls: string[];
  venueId: string;
  published: boolean;
};
type ShowtimeRow = {
  id: string;
  showId: string;
  startsAt: Date;
  endsAt: Date | null;
  active: boolean;
};
type TicketRow = {
  id: string;
  showtimeId: string;
  name: string;
  pricePaise: string;
  inventory: number;
  remaining: number;
  active: boolean;
};
type UserRow = Partial<User> & { id: string };

function uuid(seq: number) {
  return `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`;
}

function memoryRepos() {
  const city: CityRow = { id: CITY_ID, name: "Bhubaneswar", slug: "bhubaneswar", active: true };
  const cities: CityRow[] = [city];
  const venues: VenueRow[] = [
    {
      id: ACTIVE_VENUE_ID,
      name: "Rabindra Mandap",
      address: "Unit-1, Bhubaneswar",
      cityId: CITY_ID,
      active: true,
      city,
    },
    {
      id: INACTIVE_VENUE_ID,
      name: "Closed Hall",
      address: null,
      cityId: CITY_ID,
      active: false,
      city,
    },
  ];
  const shows: ShowRow[] = [
    {
      id: EXISTING_SHOW_ID,
      title: "Existing Show",
      category: ShowCategory.THEATRES,
      description: null,
      mediaUrl: null,
      mediaUrls: [],
      venueId: ACTIVE_VENUE_ID,
      published: false,
    },
  ];
  const showtimes: ShowtimeRow[] = [
    {
      id: EXISTING_SHOWTIME_ID,
      showId: EXISTING_SHOW_ID,
      startsAt: new Date("2026-12-27T18:30:00.000Z"),
      endsAt: null,
      active: true,
    },
  ];
  const tickets: TicketRow[] = [
    {
      id: EXISTING_TICKET_ID,
      showtimeId: EXISTING_SHOWTIME_ID,
      name: "Standard",
      pricePaise: "50000",
      inventory: 10,
      remaining: 10,
      active: true,
    },
  ];
  const users: UserRow[] = [
    {
      id: ADMIN_ID,
      name: "Seeded Admin",
      email: "admin@example.com",
      mobile: "9000000002",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-admin",
    },
    {
      id: VENDOR_ID,
      name: "Stage Vendor",
      email: "vendor@example.com",
      mobile: "9000000004",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.SHOW_CREATE,
      passwordHash: "hash-vendor",
    },
    {
      id: CUSTOMER_ID,
      name: "Customer",
      email: "customer@example.com",
      mobile: "9000000001",
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-customer",
    },
    {
      id: SUPER_ID,
      name: "Super Admin",
      email: "super@example.com",
      mobile: "9000000003",
      role: UserRole.SUPER_ADMIN,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-super",
    },
  ];
  const fees: Array<{ id: string; platformFeePaise: number; gstBasisPoints: number; active: boolean }> = [
    { id: "fee-1", platformFeePaise: 4900, gstBasisPoints: 1800, active: true },
  ];

  let venueSeq = 10;
  let showSeq = 10;
  let showtimeSeq = 10;
  let ticketSeq = 10;
  let citySeq = 10;

  const cityRepo = {
    rows: cities,
    find: jest.fn(async () => [...cities].sort((a, b) => a.name.localeCompare(b.name)).map((row) => ({ ...row }))),
    findOne: jest.fn(async ({ where }: { where: { id?: string; slug?: string } }) => {
      if (where.id) return cities.find((row) => row.id === where.id) ?? null;
      if (where.slug) return cities.find((row) => row.slug === where.slug) ?? null;
      return null;
    }),
    create: jest.fn((value: Partial<CityRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<CityRow>) => {
      const saved: CityRow = {
        id: value.id ?? uuid(citySeq++),
        name: value.name ?? "",
        slug: value.slug ?? "",
        active: value.active ?? true,
      };
      const index = cities.findIndex((row) => row.id === saved.id);
      if (index >= 0) cities[index] = saved;
      else cities.push(saved);
      return { ...saved };
    }),
  };

  const venueRepo = {
    rows: venues,
    find: jest.fn(async (opts?: { where?: { active?: boolean } }) =>
      [...venues]
        .filter((row) => (opts?.where?.active === undefined ? true : row.active === opts.where.active))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((row) => ({ ...row, city: cities.find((item) => item.id === row.cityId) ?? city })),
    ),
    findOne: jest.fn(async ({ where }: { where: { id?: string } }) => {
      const row = venues.find((item) => item.id === where.id);
      return row ? { ...row, city: cities.find((item) => item.id === row.cityId) ?? city } : null;
    }),
    create: jest.fn((value: Partial<VenueRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<VenueRow>) => {
      const saved: VenueRow = {
        id: value.id ?? uuid(venueSeq++),
        name: value.name ?? "",
        address: value.address ?? null,
        cityId: value.cityId ?? CITY_ID,
        active: value.active ?? true,
        city: cities.find((item) => item.id === (value.cityId ?? CITY_ID)) ?? city,
      };
      const index = venues.findIndex((item) => item.id === saved.id);
      if (index >= 0) venues[index] = saved;
      else venues.push(saved);
      return { ...saved };
    }),
  };

  const showRepo = {
    rows: shows,
    find: jest.fn(async () => shows.map((row) => ({ ...row, venue: venues.find((item) => item.id === row.venueId) }))),
    findOne: jest.fn(async ({ where }: { where: { id?: string } }) => {
      const row = shows.find((item) => item.id === where.id);
      return row ? { ...row } : null;
    }),
    create: jest.fn((value: Partial<ShowRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<ShowRow>) => {
      const saved: ShowRow = {
        id: value.id ?? uuid(showSeq++),
        title: value.title ?? "",
        category: value.category ?? ShowCategory.THEATRES,
        description: value.description ?? null,
        mediaUrl: value.mediaUrl ?? null,
        mediaUrls: value.mediaUrls ?? [],
        venueId: value.venueId ?? ACTIVE_VENUE_ID,
        published: value.published ?? false,
      };
      const index = shows.findIndex((item) => item.id === saved.id);
      if (index >= 0) shows[index] = saved;
      else shows.push(saved);
      return { ...saved };
    }),
    delete: jest.fn(async (id: string) => {
      const index = shows.findIndex((item) => item.id === id);
      if (index >= 0) shows.splice(index, 1);
    }),
  };

  const showtimeRepo = {
    rows: showtimes,
    find: jest.fn(async ({ where }: { where?: { showId?: string; active?: boolean } } = {}) =>
      showtimes.filter((row) => {
        if (where?.showId && row.showId !== where.showId) return false;
        if (where?.active !== undefined && row.active !== where.active) return false;
        return true;
      }),
    ),
    findOne: jest.fn(async ({ where }: { where: { id?: string } }) => showtimes.find((row) => row.id === where.id) ?? null),
    create: jest.fn((value: Partial<ShowtimeRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<ShowtimeRow>) => {
      const saved: ShowtimeRow = {
        id: value.id ?? uuid(showtimeSeq++),
        showId: value.showId ?? EXISTING_SHOW_ID,
        startsAt: value.startsAt ?? new Date(),
        endsAt: value.endsAt ?? null,
        active: value.active ?? true,
      };
      const index = showtimes.findIndex((item) => item.id === saved.id);
      if (index >= 0) showtimes[index] = saved;
      else showtimes.push(saved);
      return { ...saved };
    }),
  };

  const ticketRepo = {
    rows: tickets,
    find: jest.fn(async ({ where }: { where?: { showtimeId?: string } } = {}) =>
      tickets.filter((row) => (where?.showtimeId ? row.showtimeId === where.showtimeId : true)),
    ),
    findOne: jest.fn(async ({ where }: { where: { id?: string } }) => tickets.find((row) => row.id === where.id) ?? null),
    create: jest.fn((value: Partial<TicketRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<TicketRow>) => {
      const saved: TicketRow = {
        id: value.id ?? uuid(ticketSeq++),
        showtimeId: value.showtimeId ?? EXISTING_SHOWTIME_ID,
        name: value.name ?? "",
        pricePaise: String(value.pricePaise ?? "0"),
        inventory: value.inventory ?? 0,
        remaining: value.remaining ?? value.inventory ?? 0,
        active: value.active ?? true,
      };
      const index = tickets.findIndex((item) => item.id === saved.id);
      if (index >= 0) tickets[index] = saved;
      else tickets.push(saved);
      return { ...saved };
    }),
    createQueryBuilder: jest.fn(() => {
      let showtimeIds: string[] = [];
      const builder: {
        where: jest.Mock;
        andWhere: jest.Mock;
        getCount: jest.Mock;
      } = {
        where: jest.fn((_sql: string, params: { showtimeIds: string[] }) => {
          showtimeIds = params.showtimeIds;
          return builder;
        }),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn(async () =>
          tickets.filter((row) => showtimeIds.includes(row.showtimeId) && row.active && row.inventory > 0).length,
        ),
      };
      return builder;
    }),
  };

  const feeRepo = {
    rows: fees,
    findOne: jest.fn(async ({ where }: { where?: { active?: boolean } } = {}) => {
      if (where?.active !== undefined) return fees.find((row) => row.active === where.active) ?? null;
      return fees[0] ?? null;
    }),
    find: jest.fn(async () => fees.map((row) => ({ ...row }))),
    create: jest.fn((value: Record<string, unknown>) => ({ ...value })),
    save: jest.fn(async (value: Record<string, unknown>) => value),
    createQueryBuilder: jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn(async () => undefined),
    })),
  };

  const bookingRepo = {
    createQueryBuilder: jest.fn(() => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndMapOne: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn(async () => []),
    })),
  };

  const userRepo = {
    rows: users,
    findOne: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id) return users.find((user) => user.id === where.id) ?? null;
      if (where.email) return users.find((user) => user.email === where.email) ?? null;
      return null;
    }),
  };

  return { cityRepo, venueRepo, showRepo, showtimeRepo, ticketRepo, feeRepo, bookingRepo, userRepo };
}

describe("Admin capability HTTP API", () => {
  let app: INestApplication;
  let jwt: JwtService;
  let repos: ReturnType<typeof memoryRepos>;

  beforeAll(async () => {
    repos = memoryRepos();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PassportModule.register({ defaultStrategy: "jwt" }),
        JwtModule.register({ secret: JWT_SECRET }),
      ],
      controllers: [AdminController],
      providers: [
        AdminService,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        AdminCapabilityGuard,
        { provide: ConfigService, useValue: { get: (key: string, fallback?: string) => (key === "JWT_SECRET" ? JWT_SECRET : fallback) } },
        { provide: getRepositoryToken(Venue), useValue: repos.venueRepo },
        { provide: getRepositoryToken(City), useValue: repos.cityRepo },
        { provide: getRepositoryToken(Show), useValue: repos.showRepo },
        { provide: getRepositoryToken(Showtime), useValue: repos.showtimeRepo },
        { provide: getRepositoryToken(TicketType), useValue: repos.ticketRepo },
        { provide: getRepositoryToken(FeeSetting), useValue: repos.feeRepo },
        { provide: getRepositoryToken(Booking), useValue: repos.bookingRepo },
        { provide: getRepositoryToken(Payment), useValue: {} },
        { provide: getRepositoryToken(User), useValue: repos.userRepo },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  function token(id: string, role: UserRole, email: string) {
    return jwt.sign({ sub: id, email, role });
  }

  const vendorAuth = () => `Bearer ${token(VENDOR_ID, UserRole.ADMIN, "vendor@example.com")}`;
  const adminAuth = () => `Bearer ${token(ADMIN_ID, UserRole.ADMIN, "admin@example.com")}`;
  const customerAuth = () => `Bearer ${token(CUSTOMER_ID, UserRole.CUSTOMER, "customer@example.com")}`;
  const superAuth = () => `Bearer ${token(SUPER_ID, UserRole.SUPER_ADMIN, "super@example.com")}`;

  it("lets a vendor list active venues with city and omits inactive venues", async () => {
    const listed = await request(app.getHttpServer())
      .get("/api/v1/admin/venues")
      .set("Authorization", vendorAuth())
      .expect(200);

    expect(Array.isArray(listed.body)).toBe(true);
    expect(listed.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: ACTIVE_VENUE_ID,
          name: "Rabindra Mandap",
          cityId: CITY_ID,
          active: true,
          city: expect.objectContaining({ name: "Bhubaneswar" }),
        }),
      ]),
    );
    expect(listed.body.some((item: { id: string }) => item.id === INACTIVE_VENUE_ID)).toBe(false);
    expect(listed.body.every((item: { active: boolean }) => item.active === true)).toBe(true);
  });

  it("lets a vendor list cities with id, name, and slug", async () => {
    const listed = await request(app.getHttpServer())
      .get("/api/v1/admin/cities")
      .set("Authorization", vendorAuth())
      .expect(200);

    expect(listed.body.length).toBeGreaterThan(0);
    for (const item of listed.body) {
      expect(item).toEqual(expect.objectContaining({
        id: expect.any(String),
        name: expect.any(String),
        slug: expect.any(String),
      }));
    }
  });

  it("lets a vendor create a show, showtime, ticket type, then publish", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/admin/shows")
      .set("Authorization", vendorAuth())
      .send({ title: "Vendor Premiere", category: "theatres", venueId: ACTIVE_VENUE_ID })
      .expect(201);

    expect(created.body).toMatchObject({
      title: "Vendor Premiere",
      venueId: ACTIVE_VENUE_ID,
      published: false,
    });
    expect(created.body.id).toEqual(expect.any(String));

    const showtime = await request(app.getHttpServer())
      .post("/api/v1/admin/showtimes")
      .set("Authorization", vendorAuth())
      .send({ showId: created.body.id, startsAt: "2026-12-28T18:30:00.000Z" })
      .expect(201);
    expect(showtime.body).toMatchObject({ showId: created.body.id });
    expect(showtime.body.id).toEqual(expect.any(String));

    const ticket = await request(app.getHttpServer())
      .post("/api/v1/admin/ticket-types")
      .set("Authorization", vendorAuth())
      .send({ showtimeId: showtime.body.id, name: "Front", pricePaise: 25000, inventory: 40 })
      .expect(201);
    expect(ticket.body).toMatchObject({
      showtimeId: showtime.body.id,
      name: "Front",
      pricePaise: "25000",
      inventory: 40,
      remaining: 40,
    });

    const published = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shows/${created.body.id}`)
      .set("Authorization", vendorAuth())
      .send({ published: true })
      .expect(200);
    expect(published.body.published).toBe(true);
    expect(repos.showRepo.rows.find((row) => row.id === created.body.id)?.published).toBe(true);
  });

  it("rejects vendor POST /admin/shows with published true and does not publish a row", async () => {
    const before = repos.showRepo.rows.length;
    const res = await request(app.getHttpServer())
      .post("/api/v1/admin/shows")
      .set("Authorization", vendorAuth())
      .send({ title: "Too Soon", category: "theatres", venueId: ACTIVE_VENUE_ID, published: true })
      .expect(403);
    expect(res.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
    expect(repos.showRepo.rows).toHaveLength(before);
    expect(repos.showRepo.rows.some((row) => row.title === "Too Soon")).toBe(false);
  });

  it("denies vendor catalog writes and reads outside the allow-list", async () => {
    const showBefore = { ...repos.showRepo.rows.find((row) => row.id === EXISTING_SHOW_ID)! };
    const venueCount = repos.venueRepo.rows.length;
    const cityCount = repos.cityRepo.rows.length;
    const venueBefore = { ...repos.venueRepo.rows.find((row) => row.id === ACTIVE_VENUE_ID)! };
    const showtimeBefore = { ...repos.showtimeRepo.rows.find((row) => row.id === EXISTING_SHOWTIME_ID)! };
    const ticketBefore = { ...repos.ticketRepo.rows.find((row) => row.id === EXISTING_TICKET_ID)! };

    const denies: Array<{ method: "get" | "post" | "patch" | "put"; path: string; body?: Record<string, unknown> }> = [
      { method: "get", path: "/api/v1/admin/shows" },
      { method: "post", path: "/api/v1/admin/venues", body: { name: "Nope Hall", cityId: CITY_ID } },
      { method: "patch", path: `/api/v1/admin/venues/${ACTIVE_VENUE_ID}`, body: { active: false } },
      { method: "patch", path: `/api/v1/admin/shows/${EXISTING_SHOW_ID}`, body: { title: "Nope" } },
      { method: "patch", path: `/api/v1/admin/shows/${EXISTING_SHOW_ID}`, body: { published: false } },
      { method: "patch", path: `/api/v1/admin/showtimes/${EXISTING_SHOWTIME_ID}`, body: { active: false } },
      { method: "patch", path: `/api/v1/admin/ticket-types/${EXISTING_TICKET_ID}`, body: { active: false } },
      { method: "post", path: "/api/v1/admin/cities", body: { name: "Cuttack", slug: "cuttack" } },
      { method: "patch", path: `/api/v1/admin/cities/${CITY_ID}`, body: { name: "Nope City" } },
      { method: "get", path: "/api/v1/admin/fee-settings" },
      { method: "put", path: "/api/v1/admin/fee-settings", body: { platformFeePaise: 1 } },
      { method: "patch", path: "/api/v1/admin/fee-settings", body: { platformFeePaise: 1 } },
      { method: "get", path: "/api/v1/admin/bookings" },
      { method: "get", path: `/api/v1/admin/shows/${EXISTING_SHOW_ID}/bookings` },
    ];

    for (const attempt of denies) {
      const req = request(app.getHttpServer())[attempt.method](attempt.path).set("Authorization", vendorAuth());
      const res = attempt.body ? await req.send(attempt.body).expect(403) : await req.expect(403);
      expect(res.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
    }

    expect(repos.venueRepo.rows).toHaveLength(venueCount);
    expect(repos.cityRepo.rows).toHaveLength(cityCount);
    expect(repos.venueRepo.rows.find((row) => row.id === ACTIVE_VENUE_ID)).toMatchObject({
      name: venueBefore.name,
      active: venueBefore.active,
    });
    expect(repos.showRepo.rows.find((row) => row.id === EXISTING_SHOW_ID)).toMatchObject({
      title: showBefore.title,
      published: showBefore.published,
    });
    expect(repos.showtimeRepo.rows.find((row) => row.id === EXISTING_SHOWTIME_ID)?.active).toBe(showtimeBefore.active);
    expect(repos.ticketRepo.rows.find((row) => row.id === EXISTING_TICKET_ID)?.active).toBe(ticketBefore.active);
  });

  it("keeps the seeded full admin on venue create, show list, and bookings", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/admin/venues")
      .set("Authorization", adminAuth())
      .send({ name: "Admin Hall", address: "Unit-4", cityId: CITY_ID })
      .expect(201);
    expect(created.body).toMatchObject({
      name: "Admin Hall",
      cityId: CITY_ID,
      active: true,
    });

    const shows = await request(app.getHttpServer())
      .get("/api/v1/admin/shows")
      .set("Authorization", adminAuth())
      .expect(200);
    expect(Array.isArray(shows.body)).toBe(true);
    expect(shows.body.some((item: { id: string; title: string }) => item.id === EXISTING_SHOW_ID && item.title === "Existing Show")).toBe(true);

    const bookings = await request(app.getHttpServer())
      .get("/api/v1/admin/bookings")
      .set("Authorization", adminAuth())
      .expect(200);
    expect(bookings.body).toMatchObject({ bookings: expect.any(Array) });
  });

  it.each([
    ["customer", customerAuth],
    ["super admin", superAuth],
  ] as const)("returns 403 when %s calls GET /admin/venues or POST /admin/shows", async (_label, auth) => {
    const venues = await request(app.getHttpServer())
      .get("/api/v1/admin/venues")
      .set("Authorization", auth())
      .expect(403);
    expect(venues.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const shows = await request(app.getHttpServer())
      .post("/api/v1/admin/shows")
      .set("Authorization", auth())
      .send({ title: "Blocked", category: "theatres", venueId: ACTIVE_VENUE_ID })
      .expect(403);
    expect(shows.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
  });

  it("returns 401 when admin venue or show routes have no JWT", async () => {
    const venues = await request(app.getHttpServer()).get("/api/v1/admin/venues").expect(401);
    expect(venues.body).toMatchObject({ statusCode: 401, message: "Unauthorized" });

    const shows = await request(app.getHttpServer())
      .post("/api/v1/admin/shows")
      .send({ title: "Blocked", category: "theatres", venueId: ACTIVE_VENUE_ID })
      .expect(401);
    expect(shows.body).toMatchObject({ statusCode: 401, message: "Unauthorized" });
  });
});
