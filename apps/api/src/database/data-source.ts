import "reflect-metadata";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { DataSource } from "typeorm";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { User } from "../users/entities/user.entity";

loadEnv({ path: resolve(process.cwd(), "../../.env") });
loadEnv({ path: resolve(process.cwd(), ".env") });

export default new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:55433/bobal",
  entities: [City, Venue, Show, Showtime, TicketType, FeeSetting, User],
  synchronize: false,
  migrations: [resolve(process.cwd(), "dist/database/migrations/*.js")],
  migrationsTableName: "typeorm_migrations",
});
