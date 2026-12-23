import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { AuthService } from "./auth.service";
import { AdminCapability, UserRole } from "../users/entities/user.entity";

describe("AuthService", () => {
  const jwt = { signAsync: jest.fn(async () => "access") } as any;

  it("registers a customer even when the payload includes super_admin", async () => {
    const created: Array<Record<string, unknown>> = [];
    const users = {
      findOne: jest.fn(async () => null),
      create: jest.fn((value: Record<string, unknown>) => {
        created.push(value);
        return { id: "user-new", ...value };
      }),
      save: jest.fn(async (value: Record<string, unknown>) => value),
    };
    const service = new AuthService(users as any, jwt);
    const result = await service.register({
      email: "new@example.com",
      mobile: "9999999997",
      name: "New User",
      password: "password1",
      role: "super_admin",
    } as any);

    expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.CUSTOMER }));
    expect(created[0].role).toBe(UserRole.CUSTOMER);
    expect(result.user.role).toBe(UserRole.CUSTOMER);
    expect(result.user).toMatchObject({
      id: "user-new",
      email: "new@example.com",
      mobile: "9999999997",
      name: "New User",
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
    });
    expect(result.accessToken).toBe("access");
    expect(result.refreshToken).toMatch(/^[0-9a-f]{96}$/);
  });

  it.each(["admin", "vendor"] as const)("registers a customer even when the payload includes %s", async (role) => {
    const created: Array<Record<string, unknown>> = [];
    const users = {
      findOne: jest.fn(async () => null),
      create: jest.fn((value: Record<string, unknown>) => {
        created.push(value);
        return { id: "user-new", ...value };
      }),
      save: jest.fn(async (value: Record<string, unknown>) => value),
    };
    const service = new AuthService(users as any, jwt);
    const result = await service.register({
      email: "new@example.com",
      mobile: "9999999997",
      name: "New User",
      password: "password1",
      role,
    } as any);

    expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.CUSTOMER }));
    expect(created[0].role).toBe(UserRole.CUSTOMER);
    expect(result.user.role).toBe(UserRole.CUSTOMER);
  });

  it("rejects duplicate email or mobile", async () => {
    const users = { findOne: jest.fn(async () => ({ id: "existing" })) } as any;
    const service = new AuthService(users, jwt);
    await expect(service.register({ email: "a@b.com", mobile: "9999999999", name: "A", password: "password1" }))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects invalid login without revealing account", async () => {
    const users = { findOne: jest.fn(async () => null) } as any;
    const service = new AuthService(users, jwt);
    await expect(service.login({ email: "missing@b.com", password: "password1" }))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("returns accessToken, refreshToken, and user on password login", async () => {
    const passwordHash = await bcrypt.hash("password1", 4);
    const user = {
      id: "user-1",
      name: "Asha",
      email: "customer@example.com",
      mobile: "9999999999",
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
      passwordHash,
      refreshTokenHash: null as string | null,
      refreshExpiresAt: null as Date | null,
    };
    const users = {
      findOne: jest.fn(async () => user),
      save: jest.fn(async (saved: typeof user) => saved),
    };
    const tokens = { signAsync: jest.fn(async () => "access") };
    const service = new AuthService(users as any, tokens as any);
    const issueSession = jest.spyOn(service, "issueSession");

    const result = await service.login({ email: user.email, password: "password1" });

    expect(issueSession).toHaveBeenCalledTimes(1);
    expect(issueSession).toHaveBeenCalledWith(user);
    expect(result.accessToken).toBe("access");
    expect(result.refreshToken).toMatch(/^[0-9a-f]{96}$/);
    expect(result.user).toEqual({
      id: "user-1",
      name: "Asha",
      email: "customer@example.com",
      mobile: "9999999999",
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
    });
    expect(tokens.signAsync).toHaveBeenCalledTimes(1);
    expect(tokens.signAsync).toHaveBeenCalledWith({ sub: "user-1", email: "customer@example.com", role: UserRole.CUSTOMER });
    expect(user.refreshTokenHash).toBe(createHash("sha256").update(result.refreshToken).digest("hex"));
    expect(user.refreshTokenHash).toHaveLength(64);
    expect(user.refreshTokenHash).not.toBe(result.refreshToken);
    const expectedExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
    expect(user.refreshExpiresAt).toBeInstanceOf(Date);
    expect(Math.abs(user.refreshExpiresAt!.getTime() - expectedExpiry)).toBeLessThan(5_000);
    expect(users.save).toHaveBeenCalledWith(user);
  });

  it("does not issue a session when the password is wrong", async () => {
    const passwordHash = await bcrypt.hash("password1", 4);
    const user = {
      id: "user-1",
      email: "customer@example.com",
      passwordHash,
      refreshTokenHash: "unchanged",
    };
    const users = { findOne: jest.fn(async () => user), save: jest.fn() };
    const tokens = { signAsync: jest.fn() };
    const service = new AuthService(users as any, tokens as any);
    const issueSession = jest.spyOn(service, "issueSession");

    await expect(service.login({ email: user.email, password: "wrong-password" })).rejects.toBeInstanceOf(UnauthorizedException);

    expect(issueSession).not.toHaveBeenCalled();
    expect(users.save).not.toHaveBeenCalled();
    expect(tokens.signAsync).not.toHaveBeenCalled();
    expect(user.refreshTokenHash).toBe("unchanged");
  });

  it("rotates the refresh token hash on use", async () => {
    const oldToken = randomBytes(48).toString("hex");
    const oldHash = createHash("sha256").update(oldToken).digest("hex");
    const user = {
      id: "user-1",
      name: "Asha",
      email: "customer@example.com",
      mobile: null as string | null,
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
      refreshTokenHash: oldHash,
      refreshExpiresAt: new Date(Date.now() + 60_000),
    };
    const users = {
      findOne: jest.fn(async ({ where }: { where: { refreshTokenHash?: string } }) => {
        if (where.refreshTokenHash && where.refreshTokenHash === user.refreshTokenHash) return user;
        return null;
      }),
      save: jest.fn(async (saved: typeof user) => saved),
    };
    const tokens = { signAsync: jest.fn(async () => "access") };
    const service = new AuthService(users as any, tokens as any);

    const first = await service.refresh(oldToken);

    expect(first.accessToken).toBe("access");
    expect(first.refreshToken).toMatch(/^[0-9a-f]{96}$/);
    expect(first.refreshToken).not.toBe(oldToken);
    expect(first.user).toEqual({
      id: "user-1",
      name: "Asha",
      email: "customer@example.com",
      mobile: null,
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
    });
    expect(tokens.signAsync).toHaveBeenCalledWith({ sub: "user-1", email: "customer@example.com", role: UserRole.CUSTOMER });
    const firstHash = createHash("sha256").update(first.refreshToken).digest("hex");
    expect(user.refreshTokenHash).toBe(firstHash);
    expect(user.refreshTokenHash).not.toBe(oldHash);
    expect(users.save).toHaveBeenCalledWith(user);

    await expect(service.refresh(oldToken)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(user.refreshTokenHash).toBe(firstHash);

    const second = await service.refresh(first.refreshToken);
    expect(second.accessToken).toBe("access");
    expect(second.refreshToken).toMatch(/^[0-9a-f]{96}$/);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(user.refreshTokenHash).toBe(createHash("sha256").update(second.refreshToken).digest("hex"));
    expect(user.refreshTokenHash).not.toBe(firstHash);
    expect(second.user).toEqual(first.user);
  });

  it("returns adminCapability show_create on vendor login and full on seeded admin login", async () => {
    const passwordHash = await bcrypt.hash("password1", 4);
    const vendor = {
      id: "vendor-1",
      name: "Stage Vendor",
      email: "vendor@example.com",
      mobile: "9876500001",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.SHOW_CREATE,
      passwordHash,
      refreshTokenHash: null as string | null,
      refreshExpiresAt: null as Date | null,
    };
    const seededAdmin = {
      id: "admin-1",
      name: "Bobal Admin",
      email: "admin@bobal.local",
      mobile: "9999999999",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.FULL,
      passwordHash,
      refreshTokenHash: null as string | null,
      refreshExpiresAt: null as Date | null,
    };
    const users = {
      findOne: jest.fn(async ({ where }: { where: { email?: string } }) => {
        if (where.email === vendor.email) return vendor;
        if (where.email === seededAdmin.email) return seededAdmin;
        return null;
      }),
      save: jest.fn(async (saved: typeof vendor) => saved),
    };
    const tokens = { signAsync: jest.fn(async () => "access") };
    const service = new AuthService(users as any, tokens as any);

    const vendorSession = await service.login({ email: vendor.email, password: "password1" });
    expect(vendorSession.user.role).toBe(UserRole.ADMIN);
    expect(vendorSession.user.adminCapability).toBe(AdminCapability.SHOW_CREATE);

    const adminSession = await service.login({ email: seededAdmin.email, password: "password1" });
    expect(adminSession.user.role).toBe(UserRole.ADMIN);
    expect(adminSession.user.adminCapability).toBe(AdminCapability.FULL);
  });
});
