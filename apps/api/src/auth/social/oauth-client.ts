import { Injectable } from "@nestjs/common";
import { createHmac } from "node:crypto";

const GOOGLE_AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const FACEBOOK_VERSION = "v21.0";

export class OAuthExchangeError extends Error {
  constructor() {
    super("provider_denied");
  }
}

export type ProviderProfile =
  | { ok: true; subject: string; email: string; name: string }
  | { ok: false; reason: "unverified_email" | "provider_denied" };

@Injectable()
export class OAuthClient {
  private fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);

  useFetch(fetchImpl: typeof fetch) {
    this.fetchImpl = fetchImpl;
  }

  googleAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string }): string {
    const url = new URL(GOOGLE_AUTHORIZE);
    url.searchParams.set("client_id", input.clientId);
    url.searchParams.set("redirect_uri", input.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", input.state);
    return url.toString();
  }

  facebookAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string }): string {
    const url = new URL(`https://www.facebook.com/${FACEBOOK_VERSION}/dialog/oauth`);
    url.searchParams.set("client_id", input.clientId);
    url.searchParams.set("redirect_uri", input.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "email,public_profile");
    url.searchParams.set("state", input.state);
    return url.toString();
  }

  async exchangeGoogleCode(input: {
    code: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }): Promise<string> {
    const body = new URLSearchParams({
      code: input.code,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    });
    const response = await this.fetchImpl(GOOGLE_TOKEN, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body,
    });
    const payload = await readJson(response);
    const idToken = payload && typeof payload === "object" ? (payload as { id_token?: unknown }).id_token : undefined;
    if (!response.ok || typeof idToken !== "string" || idToken.length === 0) {
      throw new OAuthExchangeError();
    }
    return idToken;
  }

  async exchangeFacebookCode(input: {
    code: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }): Promise<{ id?: unknown; email?: unknown; name?: unknown }> {
    const tokenUrl = new URL(`https://graph.facebook.com/${FACEBOOK_VERSION}/oauth/access_token`);
    tokenUrl.searchParams.set("client_id", input.clientId);
    tokenUrl.searchParams.set("client_secret", input.clientSecret);
    tokenUrl.searchParams.set("redirect_uri", input.redirectUri);
    tokenUrl.searchParams.set("code", input.code);
    const tokenResponse = await this.fetchImpl(tokenUrl);
    const tokenPayload = await readJson(tokenResponse);
    const accessToken =
      tokenPayload && typeof tokenPayload === "object" ? (tokenPayload as { access_token?: unknown }).access_token : undefined;
    if (!tokenResponse.ok || typeof accessToken !== "string" || accessToken.length === 0) {
      throw new OAuthExchangeError();
    }
    const proof = createHmac("sha256", input.clientSecret).update(accessToken).digest("hex");
    const meUrl = new URL(`https://graph.facebook.com/${FACEBOOK_VERSION}/me`);
    meUrl.searchParams.set("fields", "id,name,email");
    meUrl.searchParams.set("access_token", accessToken);
    meUrl.searchParams.set("appsecret_proof", proof);
    const meResponse = await this.fetchImpl(meUrl);
    const mePayload = await readJson(meResponse);
    if (!meResponse.ok || !mePayload || typeof mePayload !== "object" || "error" in mePayload) {
      throw new OAuthExchangeError();
    }
    return mePayload as { id?: unknown; email?: unknown; name?: unknown };
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function readGoogleIdToken(idToken: string, clientId: string, nowMs: number): ProviderProfile {
  const parts = idToken.split(".");
  if (parts.length !== 3) return { ok: false, reason: "provider_denied" };
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return { ok: false, reason: "provider_denied" };
  }
  const iss = payload.iss;
  if (iss !== "https://accounts.google.com" && iss !== "accounts.google.com") {
    return { ok: false, reason: "provider_denied" };
  }
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(clientId)) return { ok: false, reason: "provider_denied" };
  if (typeof payload.exp !== "number" || payload.exp * 1000 <= nowMs) {
    return { ok: false, reason: "provider_denied" };
  }
  if (payload.email_verified !== true) return { ok: false, reason: "unverified_email" };
  if (typeof payload.sub !== "string" || payload.sub.trim() === "") {
    return { ok: false, reason: "provider_denied" };
  }
  if (typeof payload.email !== "string" || payload.email.trim() === "") {
    return { ok: false, reason: "provider_denied" };
  }
  const name = typeof payload.name === "string" ? payload.name : "";
  return { ok: true, subject: payload.sub.trim(), email: payload.email.trim(), name };
}

export function readFacebookProfile(profile: { id?: unknown; email?: unknown; name?: unknown }): ProviderProfile {
  if (typeof profile.id !== "string" || profile.id.trim() === "") {
    return { ok: false, reason: "provider_denied" };
  }
  if (typeof profile.email !== "string" || profile.email.trim() === "") {
    return { ok: false, reason: "unverified_email" };
  }
  const name = typeof profile.name === "string" ? profile.name : "";
  return { ok: true, subject: profile.id.trim(), email: profile.email.trim(), name };
}
