import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { Repository } from "typeorm";
import { User, UserRole } from "../../users/entities/user.entity";
import { OAuthHandoff } from "./oauth-handoff.entity";
import { OAuthClient, OAuthExchangeError, readFacebookProfile, readGoogleIdToken } from "./oauth-client";
import { SocialProvider, UserIdentity } from "./user-identity.entity";

const STATE_TTL_MS = 10 * 60 * 1000;
const HANDOFF_TTL_MS = 60 * 1000;
const BCRYPT_ROUNDS = 12;
const GOOGLE_CALLBACK_DEFAULT = "http://localhost:3001/api/v1/auth/google/callback";
const FACEBOOK_CALLBACK_DEFAULT = "http://localhost:3001/api/v1/auth/facebook/callback";
const WEB_CALLBACK_DEFAULT = "http://localhost:3000/auth/callback";

export const SOCIAL_SIGN_IN_REFUSED = "social_sign_in_refused" as const;

export type SocialErrorCode =
  | typeof SOCIAL_SIGN_IN_REFUSED
  | "unverified_email"
  | "identity_conflict"
  | "provider_denied"
  | "invalid_state";

const HANDOFF_INVALID = "Invalid or expired sign-in handoff";

export class SocialSignInRefusedError extends Error {
  readonly code = SOCIAL_SIGN_IN_REFUSED;
  constructor() {
    super(SOCIAL_SIGN_IN_REFUSED);
  }
}

export class UnverifiedEmailError extends Error {
  readonly code = "unverified_email" as const;
  constructor() {
    super("unverified_email");
  }
}

export class IdentityConflictError extends Error {
  readonly code = "identity_conflict" as const;
  constructor() {
    super("identity_conflict");
  }
}

export type SocialCallbackResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; code: SocialErrorCode; error: SocialErrorCode; redirectUrl: string };

type VerifiedProfile = { subject: string; email: string; name: string };

@Injectable()
export class SocialAuthService {
  /** Clock for OAuth state and handoff expiry. Tests may replace it. */
  now: () => number = Date.now;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserIdentity) private readonly identities: Repository<UserIdentity>,
    @InjectRepository(OAuthHandoff) private readonly handoffs: Repository<OAuthHandoff>,
    private readonly oauth: OAuthClient,
  ) {}

  async startGoogle(next?: string): Promise<{ redirectUrl: string }> {
    const settings = this.providerSettings("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL", GOOGLE_CALLBACK_DEFAULT);
    const state = this.signState("google", relativeNext(next));
    return { redirectUrl: this.oauth.googleAuthorizeUrl({ ...settings, state }) };
  }

  async startFacebook(next?: string): Promise<{ redirectUrl: string }> {
    const settings = this.providerSettings(
      "FACEBOOK_CLIENT_ID",
      "FACEBOOK_CLIENT_SECRET",
      "FACEBOOK_CALLBACK_URL",
      FACEBOOK_CALLBACK_DEFAULT,
    );
    const state = this.signState("facebook", relativeNext(next));
    return { redirectUrl: this.oauth.facebookAuthorizeUrl({ ...settings, state }) };
  }

  async handleGoogleCallback(code?: string, state?: string): Promise<SocialCallbackResult> {
    const pending = this.parseState(state, "google");
    if (!pending) return this.fail("invalid_state");
    if (!usableCode(code)) return this.fail("provider_denied");
    const settings = this.providerSettings("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL", GOOGLE_CALLBACK_DEFAULT);
    let idToken: string;
    try {
      idToken = await this.oauth.exchangeGoogleCode({ code, ...settings });
    } catch {
      return this.fail("provider_denied");
    }
    const profile = readGoogleIdToken(idToken, settings.clientId, this.now());
    if (!profile.ok) return this.fail(profile.reason);
    return this.finish("google", profile, pending.next);
  }

  async handleFacebookCallback(code?: string, state?: string): Promise<SocialCallbackResult> {
    const pending = this.parseState(state, "facebook");
    if (!pending) return this.fail("invalid_state");
    if (!usableCode(code)) return this.fail("provider_denied");
    const settings = this.providerSettings(
      "FACEBOOK_CLIENT_ID",
      "FACEBOOK_CLIENT_SECRET",
      "FACEBOOK_CALLBACK_URL",
      FACEBOOK_CALLBACK_DEFAULT,
    );
    let graph: { id?: unknown; email?: unknown; name?: unknown };
    try {
      graph = await this.oauth.exchangeFacebookCode({ code, ...settings });
    } catch (error) {
      if (error instanceof OAuthExchangeError || error instanceof Error) return this.fail("provider_denied");
      throw error;
    }
    const profile = readFacebookProfile(graph);
    if (!profile.ok) return this.fail(profile.reason);
    return this.finish("facebook", profile, pending.next);
  }

  async peekHandoff(raw: string): Promise<User> {
    const { user } = await this.loadValidHandoff(raw);
    return user;
  }

  async consumeHandoff(raw: string): Promise<void> {
    const loaded = await this.loadValidHandoff(raw).catch((error: unknown) => {
      if (error instanceof UnauthorizedException) return null;
      throw error;
    });
    if (!loaded) return;
    loaded.row.consumedAt = new Date(this.now());
    await this.handoffs.save(loaded.row);
  }

  private async loadValidHandoff(raw: string): Promise<{ row: OAuthHandoff; user: User }> {
    const token = typeof raw === "string" ? raw.trim() : "";
    if (!token) throw new UnauthorizedException(HANDOFF_INVALID);
    const row = await this.handoffs.findOne({ where: { tokenHash: hashHandoff(token) } });
    if (!row || row.consumedAt || row.expiresAt.getTime() <= this.now()) {
      throw new UnauthorizedException(HANDOFF_INVALID);
    }
    const user = await this.users.findOne({ where: { id: row.userId } });
    if (!user || user.role !== UserRole.CUSTOMER) {
      throw new UnauthorizedException(HANDOFF_INVALID);
    }
    return { row, user };
  }

  private async finish(provider: SocialProvider, profile: VerifiedProfile, next?: string): Promise<SocialCallbackResult> {
    try {
      const user = await this.linkVerifiedIdentity(provider, profile);
      const handoff = await this.createHandoff(user.id);
      return this.succeed(handoff, next);
    } catch (error) {
      if (error instanceof SocialSignInRefusedError) return this.fail(SOCIAL_SIGN_IN_REFUSED);
      if (error instanceof UnverifiedEmailError) return this.fail("unverified_email");
      if (error instanceof IdentityConflictError) return this.fail("identity_conflict");
      if (error instanceof OAuthExchangeError) return this.fail("provider_denied");
      throw error;
    }
  }

  private async linkVerifiedIdentity(provider: SocialProvider, profile: VerifiedProfile, attempt = 0): Promise<User> {
    const email = profile.email.trim();
    const subject = profile.subject.trim();
    if (!email || !subject || email.length > 255 || subject.length > 255) {
      throw new OAuthExchangeError();
    }
    const existingIdentity = await this.identities.findOne({ where: { provider, subject } });
    if (existingIdentity) {
      const linked = await this.users.findOne({ where: { id: existingIdentity.userId } });
      if (!linked || linked.role !== UserRole.CUSTOMER) throw new SocialSignInRefusedError();
      return linked;
    }

    const matches = await this.users
      .createQueryBuilder("user")
      .where("LOWER(user.email) = :email", { email: email.toLowerCase() })
      .getMany();
    if (matches.length > 1) throw new IdentityConflictError();
    const match = matches[0];
    if (match) {
      if (match.role !== UserRole.CUSTOMER) throw new SocialSignInRefusedError();
      const sameProvider = await this.identities.find({ where: { userId: match.id, provider } });
      if (sameProvider.some((row) => row.subject !== subject)) throw new IdentityConflictError();
      if (sameProvider.length === 0) {
        try {
          await this.identities.save(this.identities.create({ provider, subject, userId: match.id }));
        } catch (error) {
          if (attempt < 1 && isUniqueViolation(error)) return this.linkVerifiedIdentity(provider, profile, attempt + 1);
          throw error;
        }
      }
      return match;
    }

    const passwordHash = await bcrypt.hash(randomBytes(32).toString("base64"), BCRYPT_ROUNDS);
    const created = this.users.create({
      email,
      name: customerName(profile.name, email),
      mobile: null,
      passwordHash,
      role: UserRole.CUSTOMER,
    });
    let saved: User;
    try {
      saved = await this.users.save(created);
    } catch (error) {
      if (attempt < 1 && isUniqueViolation(error)) return this.linkVerifiedIdentity(provider, profile, attempt + 1);
      throw error;
    }
    try {
      await this.identities.save(this.identities.create({ provider, subject, userId: saved.id }));
    } catch (error) {
      if (attempt < 1 && isUniqueViolation(error)) return this.linkVerifiedIdentity(provider, profile, attempt + 1);
      throw error;
    }
    return saved;
  }

  private async createHandoff(userId: string): Promise<string> {
    const raw = randomBytes(32).toString("base64url");
    await this.handoffs.save(
      this.handoffs.create({
        tokenHash: hashHandoff(raw),
        userId,
        expiresAt: new Date(this.now() + HANDOFF_TTL_MS),
        consumedAt: null,
      }),
    );
    return raw;
  }

  private providerSettings(idKey: string, secretKey: string, callbackKey: string, fallback: string) {
    const clientId = (this.config.get<string>(idKey) ?? "").trim();
    const clientSecret = (this.config.get<string>(secretKey) ?? "").trim();
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException("Social sign-in is not configured");
    }
    const redirectUri = (this.config.get<string>(callbackKey) ?? "").trim() || fallback;
    return { clientId, clientSecret, redirectUri };
  }

  private signState(provider: SocialProvider, next?: string): string {
    const payload = { p: provider, n: next, e: this.now() + STATE_TTL_MS, r: randomBytes(16).toString("hex") };
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const sig = createHmac("sha256", this.stateSecret()).update(body).digest("base64url");
    return `${body}.${sig}`;
  }

  private parseState(state: string | undefined, provider: SocialProvider): { next?: string } | null {
    if (!state || state.length > 4096) return null;
    const dot = state.indexOf(".");
    if (dot <= 0) return null;
    const body = state.slice(0, dot);
    const sig = state.slice(dot + 1);
    const expected = createHmac("sha256", this.stateSecret()).update(body).digest("base64url");
    if (!safeEqual(sig, expected)) return null;
    let payload: { p?: unknown; n?: unknown; e?: unknown };
    try {
      payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { p?: unknown; n?: unknown; e?: unknown };
    } catch {
      return null;
    }
    if (payload.p !== provider || typeof payload.e !== "number" || payload.e <= this.now()) return null;
    const next = typeof payload.n === "string" ? relativeNext(payload.n) : undefined;
    return { next };
  }

  private stateSecret(): string {
    return this.config.get<string>("JWT_SECRET") || "change-me-in-production";
  }

  private webCallback(): string {
    return (this.config.get<string>("WEB_AUTH_CALLBACK_URL") ?? "").trim() || WEB_CALLBACK_DEFAULT;
  }

  private succeed(handoff: string, next?: string): SocialCallbackResult {
    const url = new URL(this.webCallback());
    url.searchParams.set("handoff", handoff);
    if (next) url.searchParams.set("next", next);
    return { ok: true, redirectUrl: url.toString() };
  }

  private fail(code: SocialErrorCode): SocialCallbackResult {
    const url = new URL(this.webCallback());
    url.searchParams.set("error", code);
    return { ok: false, code, error: code, redirectUrl: url.toString() };
  }
}

export function hashHandoff(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function relativeNext(next?: string): string | undefined {
  if (typeof next !== "string") return undefined;
  const value = next.trim();
  if (!value || value.length > 512) return undefined;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return undefined;
  if (value.includes("\\") || value.includes("://") || /[\u0000-\u001F]/.test(value)) return undefined;
  const path = value.split(/[?#]/, 1)[0];
  if (path.split("/").some((segment) => segment === "." || segment === "..")) return undefined;
  return value;
}

function customerName(name: string, email: string): string {
  const fromProvider = name.trim().slice(0, 255);
  if (fromProvider) return fromProvider;
  return email.split("@")[0].trim().slice(0, 255) || "Customer";
}

function usableCode(code?: string): code is string {
  return typeof code === "string" && code.length > 0 && code.length <= 2048 && !/\s/.test(code);
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: string; driverError?: { code?: string } };
  return candidate.code === "23505" || candidate.driverError?.code === "23505";
}
