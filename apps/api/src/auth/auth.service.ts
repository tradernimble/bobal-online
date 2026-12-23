import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import * as bcrypt from "bcryptjs";
import { isEmail, matches } from "class-validator";
import { createHash, randomBytes } from "node:crypto";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";
import { RegisterDto } from "../users/dto/register.dto";
import { LoginDto } from "../users/dto/login.dto";
import { UpdateProfileDto } from "../users/dto/update-profile.dto";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: UserRole;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: PublicUser & { adminCapability: AdminCapability };
};

export type ProfileResponse = {
  user: PublicUser;
  accessToken?: string;
};

const MOBILE_PATTERN = /^\+?[0-9]{10,15}$/;
const EMAIL_OR_MOBILE_TAKEN = "Email or mobile already registered";

/** Postgres unique_violation. Local to this service; do not share the social-account helper. */
function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; driverError?: { code?: unknown } };
  return candidate.code === "23505" || candidate.driverError?.code === "23505";
}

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
        ...this.toPublicUser(user),
        adminCapability: user.adminCapability ?? AdminCapability.FULL,
      },
    };
  }

  private toPublicUser(user: User): PublicUser {
    return { id: user.id, name: user.name, email: user.email, mobile: user.mobile, role: user.role };
  }

  private async requireUser(userId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  /** Trimmed, case-preserved. Same @IsEmail() check as register, which does not lowercase. */
  private profileEmail(value: unknown) {
    if (typeof value !== "string") throw new BadRequestException("email must be an email");
    const email = value.trim();
    if (!isEmail(email)) throw new BadRequestException("email must be an email");
    return email;
  }

  /** Trimmed. Same pattern as register. */
  private profileMobile(value: unknown) {
    if (typeof value !== "string") throw new BadRequestException("mobile must match /^\\+?[0-9]{10,15}$/");
    const mobile = value.trim();
    if (!matches(mobile, MOBILE_PATTERN)) throw new BadRequestException("mobile must match /^\\+?[0-9]{10,15}$/");
    return mobile;
  }

  issueSession(user: User): Promise<AuthSession> {
    return this.session(user);
  }

  async register(dto: RegisterDto): Promise<AuthSession> {
    const existing = await this.users.findOne({ where: [{ email: dto.email }, { mobile: dto.mobile }] });
    if (existing) throw new ConflictException(EMAIL_OR_MOBILE_TAKEN);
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

  async getMe(userId: string): Promise<{ user: PublicUser }> {
    const user = await this.requireUser(userId);
    return { user: this.toPublicUser(user) };
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<ProfileResponse> {
    const emailProvided = dto.email !== undefined;
    const mobileProvided = dto.mobile !== undefined;
    if (!emailProvided && !mobileProvided) {
      throw new BadRequestException("At least one of email or mobile is required");
    }

    const email = emailProvided ? this.profileEmail(dto.email) : undefined;
    const mobile = mobileProvided ? this.profileMobile(dto.mobile) : undefined;
    const user = await this.requireUser(userId);

    if (email !== undefined && email !== user.email) {
      const taken = await this.users.findOne({ where: { email } });
      if (taken && taken.id !== user.id) throw new ConflictException(EMAIL_OR_MOBILE_TAKEN);
    }
    if (mobile !== undefined && mobile !== user.mobile) {
      const taken = await this.users.findOne({ where: { mobile } });
      if (taken && taken.id !== user.id) throw new ConflictException(EMAIL_OR_MOBILE_TAKEN);
    }

    const emailChanged = email !== undefined && email !== user.email;
    if (email !== undefined) user.email = email;
    if (mobile !== undefined) user.mobile = mobile;
    try {
      await this.users.save(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(EMAIL_OR_MOBILE_TAKEN);
      throw error;
    }

    const profile: ProfileResponse = { user: this.toPublicUser(user) };
    if (emailChanged) {
      profile.accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role });
    }
    return profile;
  }
}
