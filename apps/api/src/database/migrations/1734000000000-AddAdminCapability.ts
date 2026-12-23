import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAdminCapability1734000000000 implements MigrationInterface {
  name = "AddAdminCapability1734000000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "admin_capability" character varying(32) NOT NULL DEFAULT 'full'`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "CHK_users_admin_capability" CHECK ("admin_capability" IN ('full', 'show_create'))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "CHK_users_admin_capability"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "admin_capability"`);
  }
}
