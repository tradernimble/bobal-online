import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";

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
});
