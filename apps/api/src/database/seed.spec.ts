jest.mock("./data-source", () => ({
  __esModule: true,
  default: {
    getRepository: jest.fn(),
    initialize: jest.fn(),
    destroy: jest.fn(),
  },
}));

import { AdminCapability, UserRole } from "../users/entities/user.entity";
import { backfillVendorAdminCapabilities, seedAdminUser, seedSuperAdminUser } from "./seed";

type StoredUser = {
  id: string;
  email: string;
  mobile: string | null;
  name: string;
  passwordHash: string;
  role: UserRole;
  adminCapability: AdminCapability;
};

function userRepo(seed: StoredUser[] = []) {
  const rows = seed.map((row) => ({ ...row }));
  return {
    rows,
    findOne: jest.fn(async ({ where }: { where: { email?: string; mobile?: string } }) => {
      if (where.email) return rows.find((row) => row.email === where.email) ?? null;
      if (where.mobile) return rows.find((row) => row.mobile === where.mobile) ?? null;
      return null;
    }),
    find: jest.fn(async ({ where }: { where?: { role?: UserRole } } = {}) => {
      const matched = where?.role ? rows.filter((row) => row.role === where.role) : [...rows];
      return matched.map((row) => ({ ...row }));
    }),
    create: jest.fn((value: Partial<StoredUser>) => ({ ...value })),
    save: jest.fn(async (value: StoredUser) => {
      if (!value.id) value.id = `user-${rows.length + 1}`;
      const saved = { ...value };
      const index = rows.findIndex((row) => row.id === saved.id);
      if (index >= 0) rows[index] = saved;
      else rows.push(saved);
      return saved;
    }),
  };
}

describe("privileged user seed", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.SEED_ADMIN_EMAIL = "admin@bobal.local";
    process.env.SEED_ADMIN_PASSWORD = "admin-seed-password";
    process.env.SEED_ADMIN_MOBILE = "9999999999";
    process.env.SEED_ADMIN_NAME = "Bobal Admin";
    process.env.SEED_SUPER_ADMIN_EMAIL = "superadmin@bobal.local";
    process.env.SEED_SUPER_ADMIN_PASSWORD = "super-admin-seed-password";
    process.env.SEED_SUPER_ADMIN_MOBILE = "9999999998";
    process.env.SEED_SUPER_ADMIN_NAME = "Bobal Super Admin";
    jest.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it("keeps the seeded admin as admin and upserts a distinct super admin", async () => {
    const repo = userRepo();
    const admin = await seedAdminUser(repo as never);
    const superAdmin = await seedSuperAdminUser(repo as never);

    expect(admin).toMatchObject({
      email: "admin@bobal.local",
      mobile: "9999999999",
      name: "Bobal Admin",
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.FULL,
    });
    expect(superAdmin).toMatchObject({
      email: "superadmin@bobal.local",
      mobile: "9999999998",
      name: "Bobal Super Admin",
      role: UserRole.SUPER_ADMIN,
      adminCapability: AdminCapability.FULL,
    });
    expect(repo.rows).toHaveLength(2);
    expect(repo.rows.find((row) => row.email === "admin@bobal.local")?.role).toBe(UserRole.ADMIN);
    expect(repo.rows.find((row) => row.email === "admin@bobal.local")?.adminCapability).toBe(AdminCapability.FULL);
    expect(repo.rows.find((row) => row.email === "superadmin@bobal.local")?.role).toBe(UserRole.SUPER_ADMIN);
    expect(admin.id).not.toBe(superAdmin.id);
  });

  it("does not change the seeded admin role when super admin seed runs again", async () => {
    const repo = userRepo();
    await seedAdminUser(repo as never);
    await seedSuperAdminUser(repo as never);
    await seedAdminUser(repo as never);
    await seedSuperAdminUser(repo as never);

    expect(repo.rows).toHaveLength(2);
    expect(repo.rows.find((row) => row.email === "admin@bobal.local")).toMatchObject({
      role: UserRole.ADMIN,
      name: "Bobal Admin",
      adminCapability: AdminCapability.FULL,
    });
    expect(repo.rows.find((row) => row.email === "superadmin@bobal.local")).toMatchObject({
      role: UserRole.SUPER_ADMIN,
      name: "Bobal Super Admin",
    });
  });

  it("fails when super admin email collides with the seeded admin", async () => {
    process.env.SEED_SUPER_ADMIN_EMAIL = "admin@bobal.local";
    const repo = userRepo();
    await seedAdminUser(repo as never);
    await expect(seedSuperAdminUser(repo as never)).rejects.toThrow(/collides with the seeded admin email/);
    expect(repo.rows).toHaveLength(1);
    expect(repo.rows[0].role).toBe(UserRole.ADMIN);
  });

  it("fails when super admin mobile collides with another user", async () => {
    const repo = userRepo([
      {
        id: "other-1",
        email: "other@example.com",
        mobile: "9999999998",
        name: "Other",
        passwordHash: "hash",
        role: UserRole.CUSTOMER,
        adminCapability: AdminCapability.FULL,
      },
    ]);
    await expect(seedSuperAdminUser(repo as never)).rejects.toThrow(/SEED_SUPER_ADMIN_MOBILE/);
    expect(repo.rows).toHaveLength(1);
    expect(repo.rows[0].role).toBe(UserRole.CUSTOMER);
  });

  it("forces the seeded admin to full and backfills every other admin to show_create", async () => {
    const repo = userRepo([
      {
        id: "vendor-1",
        email: "vendor@example.com",
        mobile: "9888888888",
        name: "Vendor",
        passwordHash: "hash-vendor",
        role: UserRole.ADMIN,
        adminCapability: AdminCapability.FULL,
      },
      {
        id: "super-1",
        email: "superadmin@bobal.local",
        mobile: "9999999998",
        name: "Bobal Super Admin",
        passwordHash: "hash-super",
        role: UserRole.SUPER_ADMIN,
        adminCapability: AdminCapability.FULL,
      },
    ]);

    await seedAdminUser(repo as never);
    await seedSuperAdminUser(repo as never);
    await backfillVendorAdminCapabilities(repo as never, "admin@bobal.local");

    expect(repo.rows.find((row) => row.email === "admin@bobal.local")).toMatchObject({
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.FULL,
    });
    expect(repo.rows.find((row) => row.email === "vendor@example.com")).toMatchObject({
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.SHOW_CREATE,
    });
    expect(repo.rows.find((row) => row.email === "superadmin@bobal.local")).toMatchObject({
      role: UserRole.SUPER_ADMIN,
      adminCapability: AdminCapability.FULL,
    });
  });
});
