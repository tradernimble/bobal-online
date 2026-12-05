import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1733400000000 implements MigrationInterface {
  name = "InitialSchema1733400000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("CREATE SCHEMA IF NOT EXISTS public");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP SCHEMA IF EXISTS public CASCADE");
  }
}
