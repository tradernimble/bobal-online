import { BadRequestException, ConflictException, NotFoundException, UnauthorizedException } from "@nestjs/common";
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

  function profileFixture() {
    const me = {
      id: "user-1",
      name: "Asha",
      email: "customer@example.com",
      mobile: "9999999999" as string | null,
      role: UserRole.CUSTOMER,
      passwordHash: "hashed-password",
      refreshTokenHash: "refresh-hash-unchanged",
      refreshExpiresAt: new Date("2030-01-01T00:00:00.000Z"),
    };
    const other = {
      id: "user-2",
      name: "Other",
      email: "taken@example.com",
      mobile: "8888888888",
      role: UserRole.CUSTOMER,
    };
    const rows = [me, other];
    const users = {
      findOne: jest.fn(async ({ where }: { where: { id?: string; email?: string; mobile?: string } }) => {
        if (where.id) return rows.find((row) => row.id === where.id) ?? null;
        if (where.email) return rows.find((row) => row.email === where.email) ?? null;
        if (where.mobile) return rows.find((row) => row.mobile === where.mobile) ?? null;
        return null;
      }),
      save: jest.fn(async (saved: typeof me) => saved),
    };
    const tokens = { signAsync: jest.fn(async () => "new-access") };
    const service = new AuthService(users as any, tokens as any);
    return { me, other, users, tokens, service };
  }

  it("returns the current user from the database", async () => {
    const { me, service, users } = profileFixture();

    await expect(service.getMe(me.id)).resolves.toEqual({
      user: {
        id: me.id,
        name: me.name,
        email: me.email,
        mobile: me.mobile,
        role: me.role,
      },
    });
    expect(users.findOne).toHaveBeenCalledWith({ where: { id: me.id } });

    const loaded = await service.getMe(me.id);
    expect(loaded.user).not.toHaveProperty("passwordHash");
    expect(loaded.user).not.toHaveProperty("refreshTokenHash");
    expect(JSON.stringify(loaded)).not.toContain(me.passwordHash);
    expect(JSON.stringify(loaded)).not.toContain(me.refreshTokenHash);

    await expect(service.getMe("missing")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("updates mobile only and does not issue an access token", async () => {
    const { me, service, users, tokens } = profileFixture();
    const hash = me.refreshTokenHash;
    const expires = me.refreshExpiresAt;

    const result = await service.updateMe(me.id, { mobile: " 7777777777 " });

    expect(result).toEqual({
      user: { id: me.id, name: me.name, email: me.email, mobile: "7777777777", role: me.role },
    });
    expect(result).not.toHaveProperty("accessToken");
    expect(tokens.signAsync).not.toHaveBeenCalled();
    expect(me.email).toBe("customer@example.com");
    expect(me.refreshTokenHash).toBe(hash);
    expect(me.refreshExpiresAt).toBe(expires);
    expect(users.save).toHaveBeenCalledWith(me);
  });

  it("issues a new access token when email changes and leaves the refresh hash", async () => {
    const { me, service, users, tokens } = profileFixture();
    const hash = me.refreshTokenHash;
    const expires = me.refreshExpiresAt;

    const result = await service.updateMe(me.id, { email: "  New.Customer@Example.com " });

    expect(result.user).toEqual({
      id: me.id,
      name: me.name,
      email: "New.Customer@Example.com",
      mobile: me.mobile,
      role: me.role,
    });
    expect(result.accessToken).toBe("new-access");
    expect(result).not.toHaveProperty("refreshToken");
    expect(tokens.signAsync).toHaveBeenCalledTimes(1);
    expect(tokens.signAsync).toHaveBeenCalledWith({
      sub: me.id,
      email: "New.Customer@Example.com",
      role: me.role,
    });
    expect(me.refreshTokenHash).toBe(hash);
    expect(me.refreshExpiresAt).toBe(expires);
    expect(users.save).toHaveBeenCalledWith(me);
  });

  it("rejects an email or mobile already registered to someone else", async () => {
    const { me, other, service, users, tokens } = profileFixture();
    const email = me.email;
    const mobile = me.mobile;

    await expect(service.updateMe(me.id, { email: other.email })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.updateMe(me.id, { email: other.email })).rejects.toThrow("Email or mobile already registered");
    await expect(service.updateMe(me.id, { mobile: other.mobile })).rejects.toThrow("Email or mobile already registered");

    expect(me.email).toBe(email);
    expect(me.mobile).toBe(mobile);
    expect(users.save).not.toHaveBeenCalled();
    expect(tokens.signAsync).not.toHaveBeenCalled();
  });

  it("maps a unique-violation race from save to email or mobile already registered", async () => {
    const { me, service, users, tokens } = profileFixture();
    const onColumn = Object.assign(new Error("duplicate key"), { code: "23505" });
    const onDriver = Object.assign(new Error("duplicate key"), { driverError: { code: "23505" } });
    users.save.mockRejectedValueOnce(onColumn).mockRejectedValueOnce(onDriver);

    const columnRace = service.updateMe(me.id, { email: "race@example.com" });
    await expect(columnRace).rejects.toBeInstanceOf(ConflictException);
    await expect(columnRace).rejects.toThrow("Email or mobile already registered");

    const driverRace = service.updateMe(me.id, { mobile: "7777777777" });
    await expect(driverRace).rejects.toBeInstanceOf(ConflictException);
    await expect(driverRace).rejects.toThrow("Email or mobile already registered");
    expect(tokens.signAsync).not.toHaveBeenCalled();

    users.save.mockRejectedValueOnce(Object.assign(new Error("connection reset"), { code: "08006" }));
    await expect(service.updateMe(me.id, { email: "other@example.com" })).rejects.toThrow("connection reset");
  });

  it("rejects an empty profile body", async () => {
    const { me, service, users, tokens } = profileFixture();

    await expect(service.updateMe(me.id, {})).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateMe(me.id, { email: "" })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateMe(me.id, { mobile: null as unknown as string })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateMe(me.id, { name: "Hacker" } as any)).rejects.toBeInstanceOf(BadRequestException);

    expect(me.name).toBe("Asha");
    expect(users.save).not.toHaveBeenCalled();
    expect(tokens.signAsync).not.toHaveBeenCalled();
  });

  it("does not persist name", async () => {
    const { me, service, users, tokens } = profileFixture();

    const result = await service.updateMe(me.id, { mobile: "7777777777", name: "Hacker" } as any);

    expect(me.name).toBe("Asha");
    expect(result.user.name).toBe("Asha");
    expect(result).not.toHaveProperty("accessToken");
    expect(users.save).toHaveBeenCalledWith(expect.objectContaining({ name: "Asha", mobile: "7777777777" }));
    expect(tokens.signAsync).not.toHaveBeenCalled();
  });
});
