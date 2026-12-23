import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule, JwtService } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import * as bcrypt from "bcryptjs";
import * as request from "supertest";
import { AdminController } from "../admin/admin.controller";
import { AdminService } from "../admin/admin.service";
import { AuthController } from "../auth/auth.controller";
import { AuthService } from "../auth/auth.service";
import { AdminCapabilityGuard } from "../auth/admin-capability.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { JwtStrategy } from "../auth/jwt.strategy";
import { RolesGuard } from "../auth/roles.guard";
import { SocialAuthService } from "../auth/social/social-auth.service";
import { Booking } from "../bookings/entities/booking.entity";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { Payment } from "../payments/entities/payment.entity";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";
import { SuperAdminController } from "./super-admin.controller";
import { SuperAdminService } from "./super-admin.service";

const JWT_SECRET = "test-jwt-secret";
const CITY_ID = "11111111-1111-4111-8111-111111111111";

type VenueRow = {
  id: string;
  name: string;
  address: string | null;
  cityId: string;
  active: boolean;
  city: { id: string; name: string; slug: string; active: boolean };
};

function memoryRepos() {
  const city = { id: CITY_ID, name: "Bhubaneswar", slug: "bhubaneswar", active: true };
  const cities = [city];
  const venues: VenueRow[] = [];
  let venueSeq = 1;
  const users: Array<Partial<User> & { id: string; createdAt?: Date }> = [];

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
        id: value.id ?? `venue-${venueSeq++}`,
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

  const cityRepo = {
    find: jest.fn(async () => cities.map((item) => ({ ...item }))),
  };

  const userRepo = {
    rows: users,
    find: jest.fn(async ({ where }: { where?: { role?: UserRole } } = {}) => {
      const rows = where?.role ? users.filter((user) => user.role === where.role) : [...users];
      return rows
        .slice()
        .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "") || (a.email ?? "").localeCompare(b.email ?? ""))
        .map((row) => ({ ...row }));
    }),
    findOne: jest.fn(async ({ where }: { where: Array<{ id?: string; email?: string; mobile?: string; refreshTokenHash?: string }> | { id?: string; email?: string; mobile?: string; refreshTokenHash?: string } }) => {
      const clauses = Array.isArray(where) ? where : [where];
      return (
        users.find((user) =>
          clauses.some(
            (clause) =>
              (clause.id && user.id === clause.id) ||
              (clause.email && user.email === clause.email) ||
              (clause.mobile && user.mobile === clause.mobile) ||
              (clause.refreshTokenHash && user.refreshTokenHash === clause.refreshTokenHash),
          ),
        ) ?? null
      );
    }),
    createQueryBuilder: jest.fn(() => {
      let email = "";
      let mobile = "";
      const builder: { where: jest.Mock; orWhere: jest.Mock; getOne: jest.Mock } = {
        where: jest.fn((_sql: string, params: { email: string }) => {
          email = params.email;
          return builder;
        }),
        orWhere: jest.fn((_sql: string, params: { mobile: string }) => {
          mobile = params.mobile;
          return builder;
        }),
        getOne: jest.fn(async () =>
          users.find((user) => (user.email ?? "").toLowerCase() === email || user.mobile === mobile) ?? null,
        ),
      };
      return builder;
    }),
    create: jest.fn((value: Partial<User>) => ({ ...value })),
    save: jest.fn(async (value: Partial<User> & { id?: string; createdAt?: Date }) => {
      if (!value.id) {
        const duplicate = users.find(
          (user) =>
            (value.email && (user.email ?? "").toLowerCase() === value.email.toLowerCase()) ||
            (value.mobile && user.mobile === value.mobile),
        );
        if (duplicate) {
          const error = new Error("duplicate") as Error & { code: string };
          error.code = "23505";
          throw error;
        }
        value.id = `user-${users.length + 1}`;
      }
      const saved = {
        ...value,
        id: value.id,
        createdAt: value.createdAt ?? new Date("2026-12-20T00:00:00.000Z"),
      };
      const index = users.findIndex((user) => user.id === saved.id);
      if (index >= 0) users[index] = saved;
      else users.push(saved);
      return saved;
    }),
  };

  userRepo.rows.push(
    {
      id: "customer-user",
      name: "Customer",
      email: "customer@example.com",
      mobile: "9000000001",
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-customer",
    },
    {
      id: "admin-user",
      name: "Seeded Admin",
      email: "admin@example.com",
      mobile: "9000000002",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-admin",
    },
    {
      id: "super_admin-user",
      name: "Super Admin",
      email: "super@example.com",
      mobile: "9000000003",
      role: UserRole.SUPER_ADMIN,
      adminCapability: AdminCapability.FULL,
      passwordHash: "hash-super",
    },
  );

  return { city, venueRepo, cityRepo, userRepo };
}

describe("Super admin venue HTTP API", () => {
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
      controllers: [SuperAdminController, AdminController, AuthController],
      providers: [
        SuperAdminService,
        AdminService,
        AuthService,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        AdminCapabilityGuard,
        { provide: ConfigService, useValue: { get: (key: string, fallback?: string) => (key === "JWT_SECRET" ? JWT_SECRET : fallback) } },
        { provide: SocialAuthService, useValue: {} },
        { provide: getRepositoryToken(Venue), useValue: repos.venueRepo },
        { provide: getRepositoryToken(City), useValue: repos.cityRepo },
        { provide: getRepositoryToken(Show), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(Showtime), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(TicketType), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(FeeSetting), useValue: {} },
        { provide: getRepositoryToken(Booking), useValue: {} },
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

  function token(role: UserRole) {
    return jwt.sign({ sub: `${role}-user`, email: `${role}@example.com`, role });
  }

  it("lets super admin create a venue and read it back with city", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ name: "  Rabindra Mandap  ", address: "Unit-1, Bhubaneswar", cityId: CITY_ID })
      .expect(201);

    expect(created.body).toMatchObject({
      name: "Rabindra Mandap",
      address: "Unit-1, Bhubaneswar",
      cityId: CITY_ID,
      active: true,
    });
    expect(created.body.id).toEqual(expect.any(String));

    const listed = await request(app.getHttpServer())
      .get("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .expect(200);

    expect(listed.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: created.body.id,
          name: "Rabindra Mandap",
          address: "Unit-1, Bhubaneswar",
          cityId: CITY_ID,
          active: true,
          city: { id: CITY_ID, name: "Bhubaneswar", slug: "bhubaneswar", active: true },
        }),
      ]),
    );
  });

  it("soft-deactivates a venue with PATCH active false and leaves other fields", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ name: "Town Hall", address: "Ashok Nagar", cityId: CITY_ID, active: true })
      .expect(201);

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/super-admin/venues/${created.body.id}`)
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ active: false })
      .expect(200);

    expect(patched.body).toMatchObject({
      id: created.body.id,
      name: "Town Hall",
      address: "Ashok Nagar",
      cityId: CITY_ID,
      active: false,
    });

    await request(app.getHttpServer())
      .delete(`/api/v1/super-admin/venues/${created.body.id}`)
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.statusCode).toBe(404);
        expect(res.body.message).toEqual(expect.stringMatching(/Cannot DELETE/));
      });
  });

  it("lists cities for the super admin venue picker", async () => {
    const listed = await request(app.getHttpServer())
      .get("/api/v1/super-admin/cities")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .expect(200);

    expect(listed.body).toEqual([
      { id: CITY_ID, name: "Bhubaneswar", slug: "bhubaneswar", active: true },
    ]);
  });

  it.each([
    ["customer", UserRole.CUSTOMER],
    ["admin", UserRole.ADMIN],
  ] as const)("returns 403 with Forbidden body when %s calls /super-admin/venues", async (_label, role) => {
    const getRes = await request(app.getHttpServer())
      .get("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${token(role)}`)
      .expect(403);
    expect(getRes.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const postRes = await request(app.getHttpServer())
      .post("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${token(role)}`)
      .send({ name: "Nope", cityId: CITY_ID })
      .expect(403);
    expect(postRes.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const patchRes = await request(app.getHttpServer())
      .patch("/api/v1/super-admin/venues/venue-1")
      .set("Authorization", `Bearer ${token(role)}`)
      .send({ active: false })
      .expect(403);
    expect(patchRes.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
  });

  it("lets admin POST /admin/venues and still create a venue", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/admin/venues")
      .set("Authorization", `Bearer ${token(UserRole.ADMIN)}`)
      .send({ name: "Admin Hall", address: "Unit-4", cityId: CITY_ID })
      .expect(201);

    expect(created.body).toMatchObject({
      name: "Admin Hall",
      address: "Unit-4",
      cityId: CITY_ID,
      active: true,
    });
    expect(created.body.id).toEqual(expect.any(String));
  });

  it.each([
    ["super admin", UserRole.SUPER_ADMIN],
    ["customer", UserRole.CUSTOMER],
  ] as const)("returns 403 when %s POSTs /admin/venues", async (_label, role) => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/admin/venues")
      .set("Authorization", `Bearer ${token(role)}`)
      .send({ name: "Blocked Hall", cityId: CITY_ID })
      .expect(403);
    expect(res.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
  });

  it("returns 401 with Unauthorized body when /super-admin/venues has no JWT", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/super-admin/venues").expect(401);
    expect(res.body).toMatchObject({ statusCode: 401, message: "Unauthorized" });
  });

  it("registers a customer even when the body includes role super_admin", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send({
        email: "fresh@example.com",
        mobile: "9999999996",
        name: "Fresh User",
        password: "password1",
        role: "super_admin",
      })
      .expect(201);

    expect(res.body.user).toMatchObject({
      email: "fresh@example.com",
      mobile: "9999999996",
      name: "Fresh User",
      role: UserRole.CUSTOMER,
    });
    expect(res.body.user.role).toBe("customer");
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(repos.userRepo.rows.find((user) => user.email === "fresh@example.com")?.role).toBe(UserRole.CUSTOMER);
  });

  it.each(["admin", "vendor"] as const)("registers a customer even when the body includes role %s", async (role) => {
    const email = `role-${role}@example.com`;
    const mobile = role === "admin" ? "9999999981" : "9999999982";
    const res = await request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send({
        email,
        mobile,
        name: "Role Attempt",
        password: "password1",
        role,
      })
      .expect(201);

    expect(res.body.user.role).toBe("customer");
    expect(repos.userRepo.rows.find((user) => user.email === email)?.role).toBe(UserRole.CUSTOMER);
  });
});

describe("Super admin vendor HTTP API", () => {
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
      controllers: [SuperAdminController, AdminController, AuthController],
      providers: [
        SuperAdminService,
        AdminService,
        AuthService,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        AdminCapabilityGuard,
        { provide: ConfigService, useValue: { get: (key: string, fallback?: string) => (key === "JWT_SECRET" ? JWT_SECRET : fallback) } },
        { provide: SocialAuthService, useValue: {} },
        { provide: getRepositoryToken(Venue), useValue: repos.venueRepo },
        { provide: getRepositoryToken(City), useValue: repos.cityRepo },
        { provide: getRepositoryToken(Show), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(Showtime), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(TicketType), useValue: { find: jest.fn(async () => []) } },
        { provide: getRepositoryToken(FeeSetting), useValue: {} },
        { provide: getRepositoryToken(Booking), useValue: {} },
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

  function token(role: UserRole) {
    return jwt.sign({ sub: `${role}-user`, email: `${role}@example.com`, role });
  }

  function expectNoSecrets(item: Record<string, unknown>) {
    expect(item).not.toHaveProperty("password");
    expect(item).not.toHaveProperty("credentials");
    expect(item).not.toHaveProperty("passwordHash");
    expect(item).not.toHaveProperty("refreshTokenHash");
    expect(item).not.toHaveProperty("refreshExpiresAt");
  }

  it("creates a vendor as admin and returns a one-time generated password", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({
        name: "  Stage Vendor  ",
        email: "  Vendor.One@Example.COM  ",
        mobile: "9876500001",
        password: "client-chosen",
        role: "vendor",
      })
      .expect(201);

    expect(created.body).toMatchObject({
      name: "Stage Vendor",
      email: "vendor.one@example.com",
      mobile: "9876500001",
      role: "admin",
    });
    expect(created.body.id).toEqual(expect.any(String));
    expect(created.body.createdAt).toEqual(expect.any(String));
    expect(created.body.credentials.email).toBe("vendor.one@example.com");
    expect(created.body.credentials.password).toEqual(expect.any(String));
    expect(created.body.credentials.password).toHaveLength(16);
    expect(created.body).not.toHaveProperty("password");
    expect(created.body).not.toHaveProperty("passwordHash");

    const saved = repos.userRepo.rows.find((user) => user.id === created.body.id);
    expect(saved).toBeDefined();
    expect(saved?.role).toBe(UserRole.ADMIN);
    expect(saved?.adminCapability).toBe(AdminCapability.SHOW_CREATE);
    expect(saved?.email).toBe("vendor.one@example.com");
    expect(saved?.passwordHash).toEqual(expect.any(String));
    expect(saved?.passwordHash).not.toBe(created.body.credentials.password);
    expect(saved).not.toHaveProperty("password");
    expect(created.body).not.toHaveProperty("adminCapability");
    await expect(bcrypt.compare(created.body.credentials.password, saved!.passwordHash as string)).resolves.toBe(true);

    const listed = await request(app.getHttpServer())
      .get("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .expect(200);

    const row = listed.body.find((item: { id: string }) => item.id === created.body.id);
    expect(row).toMatchObject({
      id: created.body.id,
      name: "Stage Vendor",
      email: "vendor.one@example.com",
      mobile: "9876500001",
      role: "admin",
    });
    for (const item of listed.body) expectNoSecrets(item);

    const login = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email: created.body.credentials.email, password: created.body.credentials.password })
      .expect(201);
    expect(login.body.user.role).toBe("admin");
    expect(login.body.user.adminCapability).toBe("show_create");

    const showsDenied = await request(app.getHttpServer())
      .get("/api/v1/admin/shows")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(403);
    expect(showsDenied.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const venues = await request(app.getHttpServer())
      .get("/api/v1/admin/venues")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(Array.isArray(venues.body)).toBe(true);

    const forbidden = await request(app.getHttpServer())
      .get("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(403);
    expect(forbidden.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const venuesForbidden = await request(app.getHttpServer())
      .get("/api/v1/super-admin/venues")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(403);
    expect(venuesForbidden.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
  });

  it("lists only admin operators and never returns secrets", async () => {
    repos.userRepo.rows.push(
      {
        id: "seed-admin",
        name: "Seeded Admin",
        email: "seed-admin@example.com",
        mobile: "9876500091",
        role: UserRole.ADMIN,
        adminCapability: AdminCapability.FULL,
        passwordHash: "hash-admin",
        refreshTokenHash: "refresh-admin",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "seed-super",
        name: "Seeded Super",
        email: "seed-super@example.com",
        mobile: "9876500092",
        role: UserRole.SUPER_ADMIN,
        adminCapability: AdminCapability.FULL,
        passwordHash: "hash-super",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "seed-customer",
        name: "Seeded Customer",
        email: "seed-customer@example.com",
        mobile: "9876500093",
        role: UserRole.CUSTOMER,
        adminCapability: AdminCapability.FULL,
        passwordHash: "hash-customer",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    );

    const listed = await request(app.getHttpServer())
      .get("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .expect(200);

    expect(listed.body.some((item: { email: string }) => item.email === "seed-admin@example.com")).toBe(true);
    expect(listed.body.some((item: { email: string }) => item.email === "seed-super@example.com")).toBe(false);
    expect(listed.body.some((item: { email: string }) => item.email === "seed-customer@example.com")).toBe(false);
    expect(listed.body.every((item: { role: string }) => item.role === "admin")).toBe(true);
    for (const item of listed.body) expectNoSecrets(item);
  });

  it("returns 409 for duplicate email including different case, and for duplicate mobile", async () => {
    const first = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ name: "Dup Vendor", email: "dup.vendor@example.com", mobile: "9876500002" })
      .expect(201);

    const countAfterCreate = repos.userRepo.rows.length;

    const emailDup = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ name: "Dup Email", email: "DUP.VENDOR@example.com", mobile: "9876500003" })
      .expect(409);
    expect(emailDup.body.message).toBe("Email or mobile already registered");

    const mobileDup = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send({ name: "Dup Mobile", email: "other.vendor@example.com", mobile: "9876500002" })
      .expect(409);
    expect(mobileDup.body.message).toBe("Email or mobile already registered");

    expect(repos.userRepo.rows).toHaveLength(countAfterCreate);
    expect(repos.userRepo.rows.some((user) => user.id === first.body.id)).toBe(true);
  });

  it.each([
    ["missing name", { email: "bad.vendor@example.com", mobile: "9876500004" }],
    ["invalid email", { name: "Bad Vendor", email: "not-an-email", mobile: "9876500004" }],
    ["invalid mobile", { name: "Bad Vendor", email: "bad.vendor@example.com", mobile: "123" }],
  ] as const)("returns 400 for %s and does not create a user", async (_label, body) => {
    const before = repos.userRepo.rows.length;
    const res = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(UserRole.SUPER_ADMIN)}`)
      .send(body)
      .expect(400);
    expect(res.body.statusCode).toBe(400);
    expect(repos.userRepo.rows).toHaveLength(before);
  });

  it.each([
    ["customer", UserRole.CUSTOMER],
    ["admin", UserRole.ADMIN],
  ] as const)("returns 403 with Forbidden body when %s calls /super-admin/vendors", async (_label, role) => {
    const getRes = await request(app.getHttpServer())
      .get("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(role)}`)
      .expect(403);
    expect(getRes.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });

    const postRes = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .set("Authorization", `Bearer ${token(role)}`)
      .send({ name: "Nope", email: "nope@example.com", mobile: "9876500005" })
      .expect(403);
    expect(postRes.body).toMatchObject({ statusCode: 403, message: "Forbidden resource" });
  });

  it("returns 401 with Unauthorized body when /super-admin/vendors has no JWT", async () => {
    const getRes = await request(app.getHttpServer()).get("/api/v1/super-admin/vendors").expect(401);
    expect(getRes.body).toMatchObject({ statusCode: 401, message: "Unauthorized" });

    const postRes = await request(app.getHttpServer())
      .post("/api/v1/super-admin/vendors")
      .send({ name: "Nope", email: "nope@example.com", mobile: "9876500006" })
      .expect(401);
    expect(postRes.body).toMatchObject({ statusCode: 401, message: "Unauthorized" });
  });
});

