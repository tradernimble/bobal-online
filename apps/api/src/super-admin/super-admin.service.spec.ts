import { ConflictException, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { AdminCapability, UserRole } from "../users/entities/user.entity";
import { SuperAdminService } from "./super-admin.service";

describe("SuperAdminService", () => {
  const city = { id: "city-1", name: "Bhubaneswar", slug: "bhubaneswar", active: true };
  const users = { find: jest.fn(), createQueryBuilder: jest.fn(), create: jest.fn(), save: jest.fn() };

  it("lists venues including inactive rows with city fields", async () => {
    const venues = {
      find: jest.fn(async () => [
        {
          id: "v1",
          name: "Rabindra Mandap",
          address: "Unit-1, Bhubaneswar",
          cityId: "city-1",
          active: true,
          city,
        },
        {
          id: "v2",
          name: "Closed Hall",
          address: null,
          cityId: "city-1",
          active: false,
          city,
        },
      ]),
    };
    const admin = { createVenue: jest.fn(), updateVenue: jest.fn(), listCities: jest.fn() };
    const service = new SuperAdminService(admin as never, venues as never, users as never);

    await expect(service.listVenues()).resolves.toEqual([
      {
        id: "v1",
        name: "Rabindra Mandap",
        address: "Unit-1, Bhubaneswar",
        cityId: "city-1",
        active: true,
        city,
      },
      {
        id: "v2",
        name: "Closed Hall",
        address: null,
        cityId: "city-1",
        active: false,
        city,
      },
    ]);
    expect(venues.find).toHaveBeenCalledWith({ relations: ["city"], order: { name: "ASC" } });
  });

  it("reuses AdminService venue writes and city list", async () => {
    const created = { id: "v1", name: "Hall", address: null, cityId: "city-1", active: true };
    const updated = { ...created, active: false };
    const cities = [city];
    const admin = {
      createVenue: jest.fn(async () => created),
      updateVenue: jest.fn(async () => updated),
      listCities: jest.fn(async () => cities),
    };
    const service = new SuperAdminService(admin as never, { find: jest.fn() } as never, users as never);

    await expect(service.createVenue({ name: "Hall", cityId: "city-1" })).resolves.toEqual(created);
    await expect(service.updateVenue("v1", { active: false })).resolves.toEqual(updated);
    await expect(service.listCities()).resolves.toEqual(cities);
    expect(admin.createVenue).toHaveBeenCalledWith({ name: "Hall", cityId: "city-1" });
    expect(admin.updateVenue).toHaveBeenCalledWith("v1", { active: false });
  });

  it("propagates venue not-found from AdminService", async () => {
    const admin = {
      updateVenue: jest.fn(async () => {
        throw new NotFoundException("Venue not found");
      }),
    };
    const service = new SuperAdminService(admin as never, { find: jest.fn() } as never, users as never);
    await expect(service.updateVenue("missing", { active: false })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("lists admin operators without password or hash fields", async () => {
    const createdAt = new Date("2026-12-20T00:00:00.000Z");
    const repo = {
      find: jest.fn(async () => [
        {
          id: "admin-1",
          name: "Seeded Admin",
          email: "admin@example.com",
          mobile: "9990001111",
          role: UserRole.ADMIN,
          createdAt,
          passwordHash: "must-not-leak",
          refreshTokenHash: "refresh-must-not-leak",
          refreshExpiresAt: createdAt,
        },
      ]),
    };
    const service = new SuperAdminService({} as never, { find: jest.fn() } as never, repo as never);

    const listed = await service.listVendors();
    expect(repo.find).toHaveBeenCalledWith({
      where: { role: UserRole.ADMIN },
      order: { name: "ASC", email: "ASC" },
    });
    expect(listed).toEqual([
      {
        id: "admin-1",
        name: "Seeded Admin",
        email: "admin@example.com",
        mobile: "9990001111",
        role: "admin",
        createdAt: "2026-12-20T00:00:00.000Z",
      },
    ]);
    expect(listed[0]).not.toHaveProperty("password");
    expect(listed[0]).not.toHaveProperty("credentials");
    expect(listed[0]).not.toHaveProperty("passwordHash");
    expect(listed[0]).not.toHaveProperty("refreshTokenHash");
    expect(listed[0]).not.toHaveProperty("refreshExpiresAt");
  });

  it("creates an admin with a generated password hashed at cost 12", async () => {
    const createdAt = new Date("2026-12-20T01:00:00.000Z");
    const builder = {
      where: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn(async () => null),
    };
    const repo = {
      createQueryBuilder: jest.fn(() => builder),
      create: jest.fn((value: Record<string, unknown>) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: "vendor-1",
        createdAt,
      })),
    };
    const service = new SuperAdminService({} as never, { find: jest.fn() } as never, repo as never);

    const created = await service.createVendor({
      name: "  New Vendor  ",
      email: "  Vendor@Example.COM  ",
      mobile: "  9876543210  ",
    });

    expect(builder.where).toHaveBeenCalledWith("LOWER(user.email) = :email", { email: "vendor@example.com" });
    expect(builder.orWhere).toHaveBeenCalledWith("user.mobile = :mobile", { mobile: "9876543210" });
    expect(created.role).toBe("admin");
    expect(created.email).toBe("vendor@example.com");
    expect(created.credentials.email).toBe("vendor@example.com");
    expect(created.credentials.password).toHaveLength(16);
    expect(created).not.toHaveProperty("passwordHash");
    const saved = repo.save.mock.calls[0][0] as { passwordHash: string; role: UserRole; adminCapability: AdminCapability };
    expect(saved.role).toBe(UserRole.ADMIN);
    expect(saved.adminCapability).toBe(AdminCapability.SHOW_CREATE);
    expect(created).not.toHaveProperty("adminCapability");
    expect(saved.passwordHash).not.toBe(created.credentials.password);
    expect(saved).not.toHaveProperty("password");
    await expect(bcrypt.compare(created.credentials.password, saved.passwordHash)).resolves.toBe(true);
    expect(saved.passwordHash.startsWith("$2a$12$") || saved.passwordHash.startsWith("$2b$12$")).toBe(true);
  });

  it("rejects a duplicate vendor email or mobile", async () => {
    const builder = {
      where: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn(async () => ({ id: "existing" })),
    };
    const repo = {
      createQueryBuilder: jest.fn(() => builder),
      create: jest.fn(),
      save: jest.fn(),
    };
    const service = new SuperAdminService({} as never, { find: jest.fn() } as never, repo as never);

    await expect(
      service.createVendor({ name: "Dup", email: "dup@example.com", mobile: "9876543210" }),
    ).rejects.toMatchObject({ message: "Email or mobile already registered" });
    await expect(
      service.createVendor({ name: "Dup", email: "dup@example.com", mobile: "9876543210" }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
