import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddSuperAdminRole1733900000000 implements MigrationInterface {
  name = "AddSuperAdminRole1733900000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'super_admin'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const rows: Array<{ exists: boolean }> = await queryRunner.query(
      `SELECT EXISTS(SELECT 1 FROM "users" WHERE "role" = 'super_admin') AS "exists"`,
    );
    if (rows[0]?.exists) {
      throw new Error("Cannot revert AddSuperAdminRole while a super_admin user exists");
    }

    await queryRunner.query(`ALTER TYPE "public"."user_role" RENAME TO "user_role_old"`);
    await queryRunner.query(`CREATE TYPE "public"."user_role" AS ENUM('customer', 'admin')`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT`);
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "role" TYPE "public"."user_role" USING "role"::text::"public"."user_role"`,
    );
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'customer'`);
    await queryRunner.query(`DROP TYPE "public"."user_role_old"`);
  }
}
