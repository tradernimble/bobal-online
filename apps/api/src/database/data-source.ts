import "reflect-metadata";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { DataSource } from "typeorm";

loadEnv({ path: resolve(process.cwd(), "../../.env") });
loadEnv({ path: resolve(process.cwd(), ".env") });

export default new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:55433/bobal",
  synchronize: false,
  migrations: [resolve(process.cwd(), "dist/database/migrations/*.js")],
  migrationsTableName: "typeorm_migrations",
});
