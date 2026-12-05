import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateUsers1733500000000 implements MigrationInterface {
  name = "CreateUsers1733500000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TYPE "public"."user_role" AS ENUM(\'customer\', \'admin\')',
    );
    await queryRunner.query(`
      CREATE TABLE "public"."users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(255) NOT NULL,
        "mobile" character varying(32) NOT NULL,
        "name" character varying(255) NOT NULL,
        "password_hash" character varying(255) NOT NULL,
        "role" "public"."user_role" NOT NULL DEFAULT 'customer',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "UQ_users_mobile" UNIQUE ("mobile")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "public"."users"');
    await queryRunner.query('DROP TYPE "public"."user_role"');
  }
}
