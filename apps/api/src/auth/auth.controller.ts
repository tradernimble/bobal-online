import { Body, Controller, Get, Patch, Post, Query, Redirect, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { SocialAuthService } from "./social/social-auth.service";
import { RegisterDto } from "../users/dto/register.dto";
import { LoginDto } from "../users/dto/login.dto";
import { UpdateProfileDto } from "../users/dto/update-profile.dto";
import { User } from "../users/entities/user.entity";

const TOKEN_QUERY_KEYS = ["accessToken", "refreshToken", "access_token", "refresh_token"];
const REFUSAL = "social_sign_in_refused";
const INVALID_HANDOFF = "Invalid or expired sign-in handoff";
const DEFAULT_WEB_CALLBACK = "http://localhost:3000/auth/callback";

type SocialRedirect = { redirectUrl?: string; error?: string };

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly social: SocialAuthService,
    private readonly config: ConfigService,
  ) {}

  @Post("register")
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post("login")
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post("refresh")
  refresh(@Body("refreshToken") refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException("Refresh token required");
    return this.auth.refresh(refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  me(@Req() req: { user: { id: string } }) {
    return this.auth.getMe(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("me")
  updateMe(@Req() req: { user: { id: string } }, @Body() dto: UpdateProfileDto) {
    return this.auth.updateMe(req.user.id, dto);
  }

  @Get("google")
  @Redirect()
  async google(@Query("next") next?: string | string[]) {
    return this.providerRedirect(await this.social.startGoogle(this.optionalNext(next)));
  }

  @Get("facebook")
  @Redirect()
  async facebook(@Query("next") next?: string | string[]) {
    return this.providerRedirect(await this.social.startFacebook(this.optionalNext(next)));
  }

  @Get("google/callback")
  @Redirect()
  googleCallback(@Query("code") code?: string | string[], @Query("state") state?: string | string[]) {
    return this.completeCallback(() => this.social.handleGoogleCallback(this.queryString(code), this.queryString(state)));
  }

  @Get("facebook/callback")
  @Redirect()
  facebookCallback(@Query("code") code?: string | string[], @Query("state") state?: string | string[]) {
    return this.completeCallback(() => this.social.handleFacebookCallback(this.queryString(code), this.queryString(state)));
  }

  @Post("social/session")
  async socialSession(@Body("handoff") handoff?: unknown) {
    if (typeof handoff !== "string" || handoff.length === 0) {
      throw new UnauthorizedException(INVALID_HANDOFF);
    }
    let user: User;
    try {
      user = await this.social.peekHandoff(handoff);
    } catch {
      throw new UnauthorizedException(INVALID_HANDOFF);
    }
    const session = await this.auth.issueSession(user);
    try {
      await this.social.consumeHandoff(handoff);
    } catch {
      throw new UnauthorizedException(INVALID_HANDOFF);
    }
    return session;
  }

  private async completeCallback(load: () => Promise<SocialRedirect>) {
    try {
      return this.callbackRedirect(await load());
    } catch (error) {
      if (error instanceof UnauthorizedException || this.isRefusal(error)) return this.refusalRedirect();
      throw error;
    }
  }

  private providerRedirect(result: SocialRedirect | undefined) {
    if (!result?.redirectUrl) return this.refusalRedirect();
    return this.redirectWithoutTokens(result.redirectUrl);
  }

  private callbackRedirect(result?: SocialRedirect) {
    if (!result?.redirectUrl || result.error === REFUSAL) {
      if (result?.redirectUrl) return this.forceRefusal(result.redirectUrl);
      return this.refusalRedirect();
    }
    return this.redirectWithoutTokens(result.redirectUrl);
  }

  private redirectWithoutTokens(target: string) {
    const url = this.parseHttpUrl(target);
    if (!url) return this.refusalRedirect();
    const leaked = TOKEN_QUERY_KEYS.some((key) => url.searchParams.has(key));
    for (const key of TOKEN_QUERY_KEYS) url.searchParams.delete(key);
    if (leaked || url.searchParams.get("error") === REFUSAL) {
      url.searchParams.set("error", REFUSAL);
      url.searchParams.delete("handoff");
    }
    return { url: url.toString(), statusCode: 302 };
  }

  private forceRefusal(target: string) {
    const url = this.parseHttpUrl(target) ?? this.webCallbackUrl();
    for (const key of TOKEN_QUERY_KEYS) url.searchParams.delete(key);
    url.searchParams.delete("handoff");
    url.searchParams.set("error", REFUSAL);
    return { url: url.toString(), statusCode: 302 };
  }

  private refusalRedirect() {
    const url = this.webCallbackUrl();
    for (const key of TOKEN_QUERY_KEYS) url.searchParams.delete(key);
    url.searchParams.delete("handoff");
    url.searchParams.set("error", REFUSAL);
    return { url: url.toString(), statusCode: 302 };
  }

  private webCallbackUrl() {
    const configured = this.config.get<string>("WEB_AUTH_CALLBACK_URL")?.trim() || DEFAULT_WEB_CALLBACK;
    return this.parseHttpUrl(configured) ?? new URL(DEFAULT_WEB_CALLBACK);
  }

  private parseHttpUrl(target: string) {
    try {
      const url = new URL(target);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      return url;
    } catch {
      return null;
    }
  }

  private optionalNext(next?: string | string[]) {
    const value = Array.isArray(next) ? next[0] : next;
    return value ? value : undefined;
  }

  private queryString(value?: string | string[]) {
    const raw = Array.isArray(value) ? value[0] : value;
    return typeof raw === "string" ? raw : "";
  }

  private isRefusal(error: unknown) {
    if (!error || typeof error !== "object") return false;
    const candidate = error as { code?: unknown; error?: unknown; message?: unknown };
    return candidate.code === REFUSAL || candidate.error === REFUSAL || candidate.message === REFUSAL;
  }
}
