import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { AuthService } from "./auth.service";
import { UserRole } from "../users/entities/user.entity";

describe("AuthService", () => {
  const jwt = { signAsync: jest.fn(async () => "access") } as any;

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
});
