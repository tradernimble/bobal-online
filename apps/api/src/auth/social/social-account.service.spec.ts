import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { AuthService } from "../auth.service";
import { UserRole } from "../../users/entities/user.entity";
import { OAuthClient } from "./oauth-client";
import { hashHandoff, SocialAuthService, type SocialCallbackResult } from "./social-account.service";

const CLIENTS: Record<string, string> = {
  GOOGLE_CLIENT_ID: "google-client",
  GOOGLE_CLIENT_SECRET: "google-secret",
  FACEBOOK_CLIENT_ID: "facebook-client",
  FACEBOOK_CLIENT_SECRET: "facebook-secret",
  JWT_SECRET: "test-jwt-secret",
};

type UserRow = {
  id: string;
  email: string;
  name: string;
  mobile: string | null;
  passwordHash: string;
  role: UserRole;
  refreshTokenHash: string | null;
};

type IdentityRow = {
  id: string;
  provider: "google" | "facebook";
  subject: string;
  userId: string;
};

type HandoffRow = {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  consumedAt: Date | null;
};

function configFrom(values: Record<string, string | undefined>) {
  return { get: (key: string) => values[key] };
}

function userRepo(seed: UserRow[] = []) {
  const rows = seed.map((row) => ({ ...row }));
  return {
    rows,
    create: jest.fn((value: Partial<UserRow>) => ({ ...value })),
    save: jest.fn(async (value: Partial<UserRow>) => {
      const saved: UserRow = {
        id: value.id ?? `user-${rows.length + 1}`,
        email: value.email ?? "",
        name: value.name ?? "",
        mobile: value.mobile ?? null,
        passwordHash: value.passwordHash ?? "",
        role: value.role ?? UserRole.CUSTOMER,
        refreshTokenHash: value.refreshTokenHash ?? null,
      };
      const index = rows.findIndex((row) => row.id === saved.id);
      if (index >= 0) rows[index] = saved;
      else rows.push(saved);
      return saved;
    }),
    findOne: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id) return rows.find((row) => row.id === where.id) ?? null;
      if (where.email) return rows.find((row) => row.email === where.email) ?? null;
      return null;
    }),
    createQueryBuilder: jest.fn(() => {
      let email = "";
      const builder: { where: jest.Mock; getMany: jest.Mock } = {
        where: jest.fn((_sql: string, params: { email: string }) => {
          email = params.email;
          return builder;
        }),
        getMany: jest.fn(async () => rows.filter((row) => row.email.toLowerCase() === email)),
      };
      return builder;
    }),
  };
}

function identityRepo(seed: IdentityRow[] = []) {
  const rows = seed.map((row) => ({ ...row }));
  const matches = (row: IdentityRow, where: Partial<IdentityRow>) => {
    if (where.provider && row.provider !== where.provider) return false;
    if (where.subject && row.subject !== where.subject) return false;
    if (where.userId && row.userId !== where.userId) return false;
    return true;
  };
  return {
    rows,
    create: jest.fn((value: Partial<IdentityRow>) => ({ ...value })),
    save: jest.fn(async (value: IdentityRow) => {
      const saved = { ...value, id: value.id ?? `identity-${rows.length + 1}` };
      const index = rows.findIndex((row) => row.id === saved.id);
      if (index >= 0) rows[index] = saved;
      else rows.push(saved);
      return saved;
    }),
    find: jest.fn(async ({ where }: { where: Partial<IdentityRow> }) => rows.filter((row) => matches(row, where))),
    findOne: jest.fn(async ({ where }: { where: Partial<IdentityRow> }) => rows.find((row) => matches(row, where)) ?? null),
  };
}

function handoffRepo() {
  const rows: HandoffRow[] = [];
  return {
    rows,
    create: jest.fn((value: Partial<HandoffRow>) => ({ ...value })),
    save: jest.fn(async (value: HandoffRow) => {
      const saved = { ...value, id: value.id ?? `handoff-${rows.length + 1}` };
      const index = rows.findIndex((row) => row.id === saved.id);
      if (index >= 0) rows[index] = saved;
      else rows.push(saved);
      return saved;
    }),
    findOne: jest.fn(async ({ where }: { where: { tokenHash?: string } }) => {
      return rows.find((row) => row.tokenHash === where.tokenHash) ?? null;
    }),
  };
}

function googleIdToken(overrides: Record<string, unknown> = {}) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: "https://accounts.google.com",
      aud: "google-client",
      exp: 2_000_000_000,
      sub: "google-subject",
      email: "Ada@Example.com",
      email_verified: true,
      name: "Ada Lovelace",
      role: "admin",
      ...overrides,
    }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

function harness(options?: {
  users?: UserRow[];
  identities?: IdentityRow[];
  config?: Record<string, string | undefined>;
}) {
  const users = userRepo(options?.users);
  const identities = identityRepo(options?.identities);
  const handoffs = handoffRepo();
  const oauth = new OAuthClient();
  const fetchMock = jest.fn();
  oauth.useFetch(fetchMock as unknown as typeof fetch);
  const service = new SocialAuthService(
    configFrom({ ...CLIENTS, ...options?.config }) as never,
    users as never,
    identities as never,
    handoffs as never,
    oauth,
  );
  return { service, users, identities, handoffs, fetchMock };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function completeGoogle(env: ReturnType<typeof harness>, token: string, next?: string) {
  env.fetchMock.mockImplementation(async (url: string | URL, init?: RequestInit) => {
    expect(String(url)).toBe("https://oauth2.googleapis.com/token");
    expect(init?.method).toBe("POST");
    const body = String(init?.body);
    expect(body).toContain("grant_type=authorization_code");
    expect(body).toContain("client_id=google-client");
    expect(body).toContain("client_secret=google-secret");
    expect(body).toContain("redirect_uri=http%3A%2F%2Flocalhost%3A3001%2Fapi%2Fv1%2Fauth%2Fgoogle%2Fcallback");
    return jsonResponse({ id_token: token });
  });
  const start = await env.service.startGoogle(next);
  const authorize = new URL(start.redirectUrl);
  expect(authorize.origin).toBe("https://accounts.google.com");
  expect(authorize.pathname).toBe("/o/oauth2/v2/auth");
  expect(authorize.searchParams.get("scope")).toBe("openid email profile");
  expect(authorize.searchParams.get("response_type")).toBe("code");
  expect(authorize.searchParams.get("redirect_uri")).toBe("http://localhost:3001/api/v1/auth/google/callback");
  expect(start.redirectUrl).not.toContain("google-secret");
  expect(start.redirectUrl).not.toContain("client_secret");
  const state = authorize.searchParams.get("state");
  const result = await env.service.handleGoogleCallback("auth-code", state ?? undefined);
  return { start, result };
}

async function completeFacebook(
  env: ReturnType<typeof harness>,
  profile: { id: string; name?: string; email?: string },
  next?: string,
) {
  env.fetchMock.mockImplementation(async (url: string | URL) => {
    const href = String(url);
    if (href.includes("/oauth/access_token")) {
      expect(href).toContain("client_id=facebook-client");
      expect(href).toContain("client_secret=facebook-secret");
      expect(href).toContain("code=auth-code");
      return jsonResponse({ access_token: "fb-user-token" });
    }
    if (href.includes("/me")) {
      expect(href).toContain("fields=id%2Cname%2Cemail");
      expect(href).not.toContain("client_secret");
      return jsonResponse(profile);
    }
    throw new Error(`unexpected fetch ${href}`);
  });
  const start = await env.service.startFacebook(next);
  const authorize = new URL(start.redirectUrl);
  expect(authorize.origin).toBe("https://www.facebook.com");
  expect(authorize.pathname).toBe("/v21.0/dialog/oauth");
  expect(authorize.searchParams.get("scope")).toBe("email,public_profile");
  expect(authorize.searchParams.get("redirect_uri")).toBe("http://localhost:3001/api/v1/auth/facebook/callback");
  expect(start.redirectUrl).not.toContain("facebook-secret");
  expect(start.redirectUrl).not.toContain("client_secret");
  const result = await env.service.handleFacebookCallback("auth-code", authorize.searchParams.get("state") ?? undefined);
  return { start, result };
}

function customer(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: "cust-1",
    email: "ada@example.com",
    name: "Ada",
    mobile: "9990001111",
    passwordHash: "existing-hash",
    role: UserRole.CUSTOMER,
    refreshTokenHash: "existing-refresh",
    ...overrides,
  };
}

function admin(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: "admin-1",
    email: "root@example.com",
    name: "Root",
    mobile: "9990002222",
    passwordHash: "admin-hash",
    role: UserRole.ADMIN,
    refreshTokenHash: "admin-refresh",
    ...overrides,
  };
}

function superAdmin(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: "super-1",
    email: "super@example.com",
    name: "Super",
    mobile: "9990003333",
    passwordHash: "super-hash",
    role: UserRole.SUPER_ADMIN,
    refreshTokenHash: "super-refresh",
    ...overrides,
  };
}

function expectCustomerUser(user: object, expected: Record<string, unknown>) {
  expect(user).toMatchObject(expected);
  expect(user).not.toHaveProperty("accessToken");
  expect(user).not.toHaveProperty("refreshToken");
}

function expectRefused(result: SocialCallbackResult, code: string) {
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.code).toBe(code);
  const back = new URL(result.redirectUrl);
  expect(`${back.origin}${back.pathname}`).toBe("http://localhost:3000/auth/callback");
  expect(back.searchParams.get("error")).toBe(code);
  expect(back.searchParams.get("handoff")).toBeNull();
  expect(result.redirectUrl).not.toContain("accessToken");
  expect(result.redirectUrl).not.toContain("refreshToken");
}

describe("SocialAuthService linking", () => {
  it("creates one customer for a verified Google email and rejects a guessed password", async () => {
    const env = harness();
    const { result } = await completeGoogle(env, googleIdToken(), "/tickets");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const back = new URL(result.redirectUrl);
    expect(`${back.origin}${back.pathname}`).toBe("http://localhost:3000/auth/callback");
    expect(back.searchParams.get("next")).toBe("/tickets");
    const raw = back.searchParams.get("handoff");
    expect(raw).toEqual(expect.any(String));
    expect(result.redirectUrl).not.toContain("accessToken");
    expect(result.redirectUrl).not.toContain("refreshToken");

    expect(env.users.rows).toHaveLength(1);
    const created = env.users.rows[0];
    expect(created).toMatchObject({
      role: UserRole.CUSTOMER,
      mobile: null,
      email: "Ada@Example.com",
      name: "Ada Lovelace",
      refreshTokenHash: null,
    });
    expect(created.passwordHash).toMatch(/^\$2[ab]\$/);
    expect(env.identities.rows).toEqual([
      expect.objectContaining({ provider: "google", subject: "google-subject", userId: created.id }),
    ]);
    expect(env.handoffs.rows).toHaveLength(1);
    expect(env.handoffs.rows[0].tokenHash).toBe(hashHandoff(raw as string));
    expect(env.handoffs.rows[0].userId).toBe(created.id);
    expect(JSON.stringify(env.handoffs.rows[0])).not.toContain(raw);

    const login = new AuthService(env.users as never, { signAsync: jest.fn(async () => "access") } as never);
    await expect(login.login({ email: created.email, password: "password1" })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(created.role).toBe(UserRole.CUSTOMER);
    expect(created.refreshTokenHash).toBeNull();
    expect(env.users.save).toHaveBeenCalledTimes(1);

    expect(env.handoffs.rows[0].consumedAt).toBeNull();
    const peeked = await env.service.peekHandoff(raw as string);
    expectCustomerUser(peeked, {
      id: created.id,
      name: "Ada Lovelace",
      email: "Ada@Example.com",
      mobile: null,
      role: UserRole.CUSTOMER,
    });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();

    await env.service.consumeHandoff(raw as string);
    expect(env.handoffs.rows[0].consumedAt).toBeInstanceOf(Date);
    const consumedAt = env.handoffs.rows[0].consumedAt;

    await expect(env.service.peekHandoff(raw as string)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(env.service.peekHandoff(raw as string)).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    await env.service.consumeHandoff(raw as string);
    expect(env.handoffs.rows[0].consumedAt).toBe(consumedAt);
    expect(env.identities.rows).toHaveLength(1);
    expect(env.users.rows).toHaveLength(1);
  });

  it("links a verified Google email to the existing customer without changing the account", async () => {
    const passwordHash = await bcrypt.hash("kept-password", 4);
    const existing = customer({ passwordHash });
    const env = harness({ users: [existing] });
    const { result } = await completeGoogle(
      env,
      googleIdToken({ email: "ADA@example.com", name: "Other Person", sub: "google-subject-2" }),
      "/account",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const linked = env.users.rows[0];
    expect(linked).toMatchObject({
      id: "cust-1",
      email: "ada@example.com",
      name: "Ada",
      mobile: "9990001111",
      passwordHash,
      role: UserRole.CUSTOMER,
      refreshTokenHash: "existing-refresh",
    });
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.identities.rows).toEqual([
      expect.objectContaining({ provider: "google", subject: "google-subject-2", userId: "cust-1" }),
    ]);
    const raw = new URL(result.redirectUrl).searchParams.get("handoff");
    const peeked = await env.service.peekHandoff(raw as string);
    expectCustomerUser(peeked, {
      id: "cust-1",
      name: "Ada",
      email: "ada@example.com",
      mobile: "9990001111",
      role: UserRole.CUSTOMER,
      passwordHash,
      refreshTokenHash: "existing-refresh",
    });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();
    expect(linked.refreshTokenHash).toBe("existing-refresh");

    const login = new AuthService(env.users as never, { signAsync: jest.fn(async () => "access") } as never);
    const passwordSession = await login.login({ email: "ada@example.com", password: "kept-password" });
    expect(passwordSession.user).toMatchObject({ id: "cust-1", name: "Ada", mobile: "9990001111", role: UserRole.CUSTOMER });
    expect(passwordSession.refreshToken).toMatch(/^[a-f0-9]{96}$/);
    expect(linked.passwordHash).toBe(passwordHash);
  });

  it("refuses a vendor-path admin email with no identity row and no session", async () => {
    const existing = admin({
      id: "vendor-1",
      email: "vendor.created@example.com",
      name: "Created Vendor",
      mobile: "9876500099",
    });
    const env = harness({ users: [existing] });
    const { result } = await completeGoogle(env, googleIdToken({ email: "VENDOR.CREATED@example.com", sub: "google-vendor" }));
    expectRefused(result, "social_sign_in_refused");
    expect(env.identities.rows).toHaveLength(0);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows).toHaveLength(1);
    expect(env.users.rows[0]).toMatchObject({
      id: "vendor-1",
      email: "vendor.created@example.com",
      role: UserRole.ADMIN,
      refreshTokenHash: "admin-refresh",
    });
  });

  it("refuses an admin email with no identity row and no session", async () => {
    const existing = admin();
    const env = harness({ users: [existing] });
    const { result } = await completeGoogle(env, googleIdToken({ email: "ROOT@example.com", sub: "google-admin" }));
    expectRefused(result, "social_sign_in_refused");
    expect(result.redirectUrl.toLowerCase()).not.toContain("admin");
    expect(result.redirectUrl).not.toContain("root@example.com");
    expect(env.identities.rows).toHaveLength(0);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows[0]).toMatchObject({
      email: "root@example.com",
      role: UserRole.ADMIN,
      refreshTokenHash: "admin-refresh",
      mobile: "9990002222",
    });
  });

  it("refuses a super_admin email with no identity row and no session", async () => {
    const existing = superAdmin();
    const env = harness({ users: [existing] });
    const { result } = await completeGoogle(env, googleIdToken({ email: "SUPER@example.com", sub: "google-super" }));
    expectRefused(result, "social_sign_in_refused");
    expect(result.redirectUrl.toLowerCase()).not.toContain("super");
    expect(result.redirectUrl).not.toContain("super@example.com");
    expect(env.identities.rows).toHaveLength(0);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows[0]).toMatchObject({
      email: "super@example.com",
      role: UserRole.SUPER_ADMIN,
      refreshTokenHash: "super-refresh",
      mobile: "9990003333",
    });
  });

  it("refuses an identity that points at a super_admin without writing or issuing a session", async () => {
    const existing = superAdmin();
    const env = harness({
      users: [existing],
      identities: [{ id: "ident-super", provider: "google", subject: "google-subject", userId: "super-1" }],
    });
    const { result } = await completeGoogle(env, googleIdToken({ email: "someone@example.com", name: "Changed" }));
    expectRefused(result, "social_sign_in_refused");
    expect(env.identities.rows).toHaveLength(1);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows[0]).toMatchObject({
      email: "super@example.com",
      name: "Super",
      role: UserRole.SUPER_ADMIN,
      refreshTokenHash: "super-refresh",
    });
  });

  it("refuses an identity that points at an admin without writing or issuing a session", async () => {
    const existing = admin();
    const env = harness({
      users: [existing],
      identities: [{ id: "ident-admin", provider: "google", subject: "google-subject", userId: "admin-1" }],
    });
    const { result } = await completeGoogle(env, googleIdToken({ email: "someone@example.com", name: "Changed" }));
    expectRefused(result, "social_sign_in_refused");
    expect(env.identities.rows).toHaveLength(1);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows[0]).toMatchObject({
      email: "root@example.com",
      name: "Root",
      role: UserRole.ADMIN,
      refreshTokenHash: "admin-refresh",
    });
  });

  it("rejects unverified Google without creating or linking a user", async () => {
    for (const emailVerified of [false, "true"]) {
      const existing = customer();
      const env = harness({ users: [existing] });
      const { result } = await completeGoogle(
        env,
        googleIdToken({ email: "ada@example.com", email_verified: emailVerified, sub: "google-unverified" }),
      );
      expectRefused(result, "unverified_email");
      expect(env.users.rows).toEqual([expect.objectContaining({ id: "cust-1", email: "ada@example.com", role: UserRole.CUSTOMER })]);
      expect(env.users.create).not.toHaveBeenCalled();
      expect(env.users.save).not.toHaveBeenCalled();
      expect(env.identities.rows).toHaveLength(0);
      expect(env.identities.save).not.toHaveBeenCalled();
      expect(env.handoffs.rows).toHaveLength(0);
    }
  });

  it("rejects Facebook without an email and does not create or link a user", async () => {
    for (const email of [undefined, "   "]) {
      const existing = customer();
      const env = harness({ users: [existing] });
      const { result } = await completeFacebook(env, { id: "fb-1", name: "Pat", email });
      expectRefused(result, "unverified_email");
      expect(env.users.rows).toHaveLength(1);
      expect(env.users.rows[0].email).toBe("ada@example.com");
      expect(env.users.create).not.toHaveBeenCalled();
      expect(env.users.save).not.toHaveBeenCalled();
      expect(env.identities.rows).toHaveLength(0);
      expect(env.handoffs.rows).toHaveLength(0);
    }
  });

  it("links a non-empty Facebook email to the existing customer", async () => {
    const env = harness({ users: [customer()] });
    const { result } = await completeFacebook(
      env,
      { id: "fb-9", email: "Ada@Example.com", name: "From Facebook" },
      "/account?tab=1",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(new URL(result.redirectUrl).searchParams.get("next")).toBe("/account?tab=1");
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.rows[0]).toMatchObject({
      id: "cust-1",
      email: "ada@example.com",
      name: "Ada",
      mobile: "9990001111",
      role: UserRole.CUSTOMER,
      refreshTokenHash: "existing-refresh",
    });
    expect(env.identities.rows).toEqual([
      expect.objectContaining({ provider: "facebook", subject: "fb-9", userId: "cust-1" }),
    ]);
    const raw = new URL(result.redirectUrl).searchParams.get("handoff") as string;
    const peeked = await env.service.peekHandoff(raw);
    expectCustomerUser(peeked, { id: "cust-1", name: "Ada", email: "ada@example.com", role: UserRole.CUSTOMER });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();
    await env.service.consumeHandoff(raw);
    expect(env.handoffs.rows[0].consumedAt).toBeInstanceOf(Date);
  });

  it("signs in an existing provider subject without changing profile fields", async () => {
    const env = harness({
      users: [customer()],
      identities: [{ id: "ident-1", provider: "google", subject: "google-subject", userId: "cust-1" }],
    });
    const { result } = await completeGoogle(
      env,
      googleIdToken({ email: "other@example.com", name: "Changed Name", sub: "google-subject" }),
    );
    expect(result.ok).toBe(true);
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.identities.rows).toHaveLength(1);
    expect(env.users.rows[0]).toMatchObject({
      email: "ada@example.com",
      name: "Ada",
      mobile: "9990001111",
      passwordHash: "existing-hash",
      role: UserRole.CUSTOMER,
      refreshTokenHash: "existing-refresh",
    });
    if (!result.ok) return;
    const peeked = await env.service.peekHandoff(new URL(result.redirectUrl).searchParams.get("handoff") as string);
    expectCustomerUser(peeked, {
      id: "cust-1",
      email: "ada@example.com",
      name: "Ada",
      mobile: "9990001111",
      role: UserRole.CUSTOMER,
      refreshTokenHash: "existing-refresh",
    });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();
  });

  it("rejects a second subject for the same provider as an identity conflict", async () => {
    const env = harness({
      users: [customer()],
      identities: [{ id: "ident-1", provider: "google", subject: "google-subject-a", userId: "cust-1" }],
    });
    const { result } = await completeGoogle(env, googleIdToken({ email: "ada@example.com", sub: "google-subject-b" }));
    expectRefused(result, "identity_conflict");
    expect(env.identities.rows.map((row) => row.subject)).toEqual(["google-subject-a"]);
    expect(env.identities.save).not.toHaveBeenCalled();
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.handoffs.rows).toHaveLength(0);
    expect(env.users.rows[0].refreshTokenHash).toBe("existing-refresh");
  });

  it("refuses when more than one user shares the verified email casing", async () => {
    const env = harness({
      users: [customer({ id: "u1", email: "ada@example.com" }), customer({ id: "u2", email: "Ada@example.com" })],
    });
    const { result } = await completeGoogle(env, googleIdToken({ email: "ADA@example.com", sub: "google-conflict" }));
    expectRefused(result, "identity_conflict");
    expect(env.identities.rows).toHaveLength(0);
    expect(env.users.save).not.toHaveBeenCalled();
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.users.rows.map((row) => row.refreshTokenHash)).toEqual(["existing-refresh", "existing-refresh"]);
  });

  it("drops a non-relative next and still links the customer", async () => {
    for (const next of ["https://evil.example/phish", "//evil.example", "/tickets/../admin"]) {
      const env = harness({ users: [customer()] });
      const { result } = await completeGoogle(env, googleIdToken({ email: "ada@example.com", sub: "sub-next" }), next);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(new URL(result.redirectUrl).searchParams.get("next")).toBeNull();
      expect(new URL(result.redirectUrl).searchParams.get("handoff")).toEqual(expect.any(String));
      expect(env.identities.rows).toHaveLength(1);
      expect(env.users.rows[0].name).toBe("Ada");
      expect(env.users.save).not.toHaveBeenCalled();
    }
  });

  it("peeks a customer for 60 seconds without consuming, then consume is single-use", async () => {
    let now = 1_700_000_000_000;
    const env = harness();
    env.service.now = () => now;
    const { result } = await completeGoogle(env, googleIdToken({ name: "" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(env.users.rows[0].name).toBe("Ada");
    expect(env.users.rows[0].role).toBe(UserRole.CUSTOMER);
    const raw = new URL(result.redirectUrl).searchParams.get("handoff") as string;
    const customerId = env.users.rows[0].id;

    now += 60_000;
    await expect(env.service.peekHandoff(raw)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(env.service.peekHandoff(raw)).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    await env.service.consumeHandoff(raw);
    expect(env.handoffs.rows[0].consumedAt).toBeNull();

    now -= 60_000;
    await expect(env.service.peekHandoff("")).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    await expect(env.service.peekHandoff("missing-handoff")).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();

    const peeked = await env.service.peekHandoff(raw);
    expectCustomerUser(peeked, {
      id: customerId,
      role: UserRole.CUSTOMER,
      mobile: null,
      name: "Ada",
      email: "Ada@Example.com",
    });
    expect(env.handoffs.rows[0].consumedAt).toBeNull();

    env.users.rows[0].role = UserRole.ADMIN;
    await expect(env.service.peekHandoff(raw)).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    await env.service.consumeHandoff(raw);
    expect(env.handoffs.rows[0].consumedAt).toBeNull();
    expect(env.handoffs.rows[0].tokenHash).toBe(hashHandoff(raw));

    env.users.rows[0].role = UserRole.CUSTOMER;
    await env.service.consumeHandoff(`  ${raw}  `);
    const consumedAt = env.handoffs.rows[0].consumedAt;
    expect(consumedAt).toEqual(new Date(now));

    await expect(env.service.peekHandoff(raw)).rejects.toMatchObject({
      message: "Invalid or expired sign-in handoff",
    });
    await env.service.consumeHandoff(raw);
    expect(env.handoffs.rows[0].consumedAt).toBe(consumedAt);
    expect(peeked).not.toHaveProperty("accessToken");
  });

  it("retries a unique-email insert once and links the customer that won the race", async () => {
    const env = harness();
    env.users.save.mockImplementationOnce(async (value: Partial<UserRow>) => {
      const saved: UserRow = {
        id: "racer",
        email: value.email ?? "",
        name: value.name ?? "",
        mobile: value.mobile ?? null,
        passwordHash: value.passwordHash ?? "",
        role: UserRole.CUSTOMER,
        refreshTokenHash: null,
      };
      env.users.rows.push(saved);
      const error = new Error("dup") as Error & { code: string };
      error.code = "23505";
      throw error;
    });
    const { result } = await completeGoogle(env, googleIdToken({ name: "   ", email: "Ada@Example.com", sub: "race-subject" }));
    expect(result.ok).toBe(true);
    expect(env.users.rows).toHaveLength(1);
    expect(env.users.rows[0]).toMatchObject({
      id: "racer",
      email: "Ada@Example.com",
      name: "Ada",
      mobile: null,
      role: UserRole.CUSTOMER,
    });
    expect(env.users.save).toHaveBeenCalledTimes(1);
    expect(env.identities.rows).toEqual([
      expect.objectContaining({ provider: "google", subject: "race-subject", userId: "racer" }),
    ]);
  });

  it("does not exchange a code when state is invalid, expired, or for the other provider", async () => {
    const env = harness();
    env.fetchMock.mockImplementation(() => {
      throw new Error("should not exchange");
    });
    const start = await env.service.startGoogle("/tickets");
    const state = new URL(start.redirectUrl).searchParams.get("state") as string;
    const tampered = `${state.slice(0, -1)}${state.endsWith("a") ? "b" : "a"}`;
    const tamperResult = await env.service.handleGoogleCallback("auth-code", tampered);
    expectRefused(tamperResult, "invalid_state");

    const facebookStart = await env.service.startFacebook();
    const facebookState = new URL(facebookStart.redirectUrl).searchParams.get("state") as string;
    const crossed = await env.service.handleGoogleCallback("auth-code", facebookState);
    expectRefused(crossed, "invalid_state");

    let now = 1_700_000_000_000;
    env.service.now = () => now;
    const fresh = await env.service.startGoogle("/tickets");
    const freshState = new URL(fresh.redirectUrl).searchParams.get("state") as string;
    now += 10 * 60 * 1000;
    const expired = await env.service.handleGoogleCallback("auth-code", freshState);
    expectRefused(expired, "invalid_state");
    expect(env.fetchMock).not.toHaveBeenCalled();
    expect(env.users.rows).toHaveLength(0);
    expect(env.identities.rows).toHaveLength(0);
  });

  it("rejects a bad Google token audience without creating a user", async () => {
    const env = harness();
    const { result } = await completeGoogle(env, googleIdToken({ aud: "other-client" }));
    expectRefused(result, "provider_denied");
    expect(env.users.create).not.toHaveBeenCalled();
    expect(env.users.rows).toHaveLength(0);
    expect(env.identities.rows).toHaveLength(0);
  });

  it("returns 503 when the provider is not configured", async () => {
    const env = harness({ config: { GOOGLE_CLIENT_ID: "  ", GOOGLE_CLIENT_SECRET: "" } });
    await expect(env.service.startGoogle()).rejects.toMatchObject({
      message: "Social sign-in is not configured",
      status: 503,
    });
    await expect(env.service.startGoogle()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(env.users.rows).toHaveLength(0);
  });
});
