import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddSocialLogin1733800000000 implements MigrationInterface {
  name = "AddSocialLogin1733800000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "mobile" DROP NOT NULL`);
    await queryRunner.query(`
      CREATE TABLE "social_identities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "provider" character varying(32) NOT NULL,
        "subject" character varying(255) NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_social_identities" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_social_identities_provider_subject" UNIQUE ("provider", "subject"),
        CONSTRAINT "UQ_social_identities_user_provider" UNIQUE ("user_id", "provider"),
        CONSTRAINT "CK_social_identities_provider" CHECK ("provider" IN ('google', 'facebook')),
        CONSTRAINT "FK_social_identities_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "oauth_handoffs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "token_hash" character varying(64) NOT NULL,
        "user_id" uuid NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "consumed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_oauth_handoffs" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_oauth_handoffs_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "FK_oauth_handoffs_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "oauth_handoffs"`);
    await queryRunner.query(`DROP TABLE "social_identities"`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "mobile" SET NOT NULL`);
  }
}
