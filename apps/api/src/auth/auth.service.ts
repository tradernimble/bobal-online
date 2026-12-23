import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import * as bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";
import { RegisterDto } from "../users/dto/register.dto";
import { LoginDto } from "../users/dto/login.dto";

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    mobile: string | null;
    role: UserRole;
    adminCapability: AdminCapability;
  };
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  private hashRefresh(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  /** Only session issuer. Password login and social handoff both go through issueSession. */
  private async session(user: User): Promise<AuthSession> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role });
    const refreshToken = randomBytes(48).toString("hex");
    user.refreshTokenHash = this.hashRefresh(refreshToken);
    user.refreshExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await this.users.save(user);
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        adminCapability: user.adminCapability ?? AdminCapability.FULL,
      },
    };
  }

  issueSession(user: User): Promise<AuthSession> {
    return this.session(user);
  }

  async register(dto: RegisterDto): Promise<AuthSession> {
    const existing = await this.users.findOne({ where: [{ email: dto.email }, { mobile: dto.mobile }] });
    if (existing) throw new ConflictException("Email or mobile already registered");
    const user = this.users.create({
      ...dto,
      passwordHash: await bcrypt.hash(dto.password, 12),
      role: UserRole.CUSTOMER,
      adminCapability: AdminCapability.FULL,
    });
    await this.users.save(user);
    return this.issueSession(user);
  }

  async login(dto: LoginDto): Promise<AuthSession> {
    const user = await this.users.findOne({ where: { email: dto.email } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid credentials");
    }
    return this.issueSession(user);
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const hash = this.hashRefresh(refreshToken);
    const user = await this.users.findOne({ where: { refreshTokenHash: hash } });
    if (!user || !user.refreshExpiresAt || user.refreshExpiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    return this.issueSession(user);
  }
}
