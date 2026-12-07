import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddShowMediaUrls1733700000000 implements MigrationInterface {
  name = "AddShowMediaUrls1733700000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "shows" ADD "media_urls" text array NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `UPDATE "shows" SET "media_urls" = ARRAY["media_url"] WHERE "media_url" IS NOT NULL AND btrim("media_url") <> ''`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "shows" DROP COLUMN "media_urls"`);
  }
}
