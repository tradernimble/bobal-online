import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { HealthModule } from "./health/health.module";
import { UsersModule } from "./users/users.module";
import { AuthModule } from "./auth/auth.module";
import { CatalogModule } from "./catalog/catalog.module";
import { BookingsModule } from "./bookings/bookings.module";
import { PaymentsModule } from "./payments/payments.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AdminModule } from "./admin/admin.module";
import { SuperAdminModule } from "./super-admin/super-admin.module";

loadEnv({ path: resolve(__dirname, "../../../.env") });

const databaseModules = process.env.DATABASE_URL
  ? [
      TypeOrmModule.forRootAsync({
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          type: "postgres" as const,
          url: config.getOrThrow<string>("DATABASE_URL"),
          autoLoadEntities: true,
          synchronize: false,
          migrations: [resolve(process.cwd(), "dist/database/migrations/*.js")],
          migrationsTableName: "typeorm_migrations",
        }),
      }),
    ]
  : [];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(__dirname, "../../../.env"), ".env"],
    }),
    ...databaseModules,
    HealthModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    BookingsModule,
    PaymentsModule,
    NotificationsModule,
    AdminModule,
    SuperAdminModule,
  ],
})
export class AppModule {}
