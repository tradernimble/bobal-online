import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateCatalogBookingPayment1733600000000 implements MigrationInterface {
  name = "CreateCatalogBookingPayment1733600000000";
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "users" ADD "refresh_token_hash" character varying(255)');
    await queryRunner.query('ALTER TABLE "users" ADD "refresh_expires_at" TIMESTAMP WITH TIME ZONE');
    await queryRunner.query('CREATE TYPE "show_category" AS ENUM(\'theatres\',\'movies\',\'eco-retreats\',\'resorts\',\'water\')');
    await queryRunner.query('CREATE TABLE "cities" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"name" varchar(100) NOT NULL,"slug" varchar(100) NOT NULL,"active" boolean NOT NULL DEFAULT true,CONSTRAINT "UQ_cities_name" UNIQUE ("name"),CONSTRAINT "UQ_cities_slug" UNIQUE ("slug"),CONSTRAINT "PK_cities" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE TABLE "venues" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"name" varchar(255) NOT NULL,"address" text,"city_id" uuid NOT NULL,"active" boolean NOT NULL DEFAULT true,CONSTRAINT "PK_venues" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "venues" ADD CONSTRAINT "FK_venues_city" FOREIGN KEY ("city_id") REFERENCES "cities"("id")');
    await queryRunner.query('CREATE TABLE "shows" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"title" varchar(255) NOT NULL,"category" "show_category" NOT NULL,"description" text,"media_url" varchar,"venue_id" uuid NOT NULL,"published" boolean NOT NULL DEFAULT false,CONSTRAINT "PK_shows" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "shows" ADD CONSTRAINT "FK_shows_venue" FOREIGN KEY ("venue_id") REFERENCES "venues"("id")');
    await queryRunner.query('CREATE TABLE "showtimes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"show_id" uuid NOT NULL,"starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,"ends_at" TIMESTAMP WITH TIME ZONE,"active" boolean NOT NULL DEFAULT true,CONSTRAINT "PK_showtimes" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "showtimes" ADD CONSTRAINT "FK_showtimes_show" FOREIGN KEY ("show_id") REFERENCES "shows"("id")');
    await queryRunner.query('CREATE TABLE "ticket_types" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"showtime_id" uuid NOT NULL,"name" varchar(100) NOT NULL,"price_paise" bigint NOT NULL,"inventory" integer NOT NULL,"remaining" integer NOT NULL DEFAULT 0,"active" boolean NOT NULL DEFAULT true,CONSTRAINT "PK_ticket_types" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "ticket_types" ADD CONSTRAINT "FK_tickets_showtime" FOREIGN KEY ("showtime_id") REFERENCES "showtimes"("id")');
    await queryRunner.query('CREATE TABLE "fee_settings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"platform_fee_paise" integer NOT NULL DEFAULT 0,"gst_basis_points" integer NOT NULL DEFAULT 1800,"active" boolean NOT NULL DEFAULT true,CONSTRAINT "PK_fee_settings" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE TYPE "booking_status" AS ENUM(\'pending_payment\',\'confirmed\',\'cancelled\',\'expired\',\'failed\')');
    await queryRunner.query('CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"user_id" uuid,"showtime_id" uuid NOT NULL,"ticket_type_id" uuid NOT NULL,"attendee_name" varchar NOT NULL,"attendee_mobile" varchar NOT NULL,"attendee_email" varchar,"quantity" integer NOT NULL,"ticket_total_paise" bigint NOT NULL,"platform_fee_paise" integer NOT NULL,"gst_paise" integer NOT NULL,"total_paise" bigint NOT NULL,"ticket_reference" varchar,"status" "booking_status" NOT NULL DEFAULT \'pending_payment\',"hold_expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),CONSTRAINT "UQ_booking_reference" UNIQUE ("ticket_reference"),CONSTRAINT "PK_bookings" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "bookings" ADD CONSTRAINT "FK_booking_user" FOREIGN KEY ("user_id") REFERENCES "users"("id")');
    await queryRunner.query('ALTER TABLE "bookings" ADD CONSTRAINT "FK_booking_showtime" FOREIGN KEY ("showtime_id") REFERENCES "showtimes"("id")');
    await queryRunner.query('ALTER TABLE "bookings" ADD CONSTRAINT "FK_booking_ticket" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_types"("id")');
    await queryRunner.query('CREATE TYPE "payment_status" AS ENUM(\'created\',\'authorized\',\'captured\',\'failed\')');
    await queryRunner.query('CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"booking_id" uuid NOT NULL,"provider_order_id" varchar,"provider_payment_id" varchar,"signature" varchar,"amount_paise" bigint NOT NULL,"status" "payment_status" NOT NULL DEFAULT \'created\', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),CONSTRAINT "UQ_payment_order" UNIQUE ("provider_order_id"),CONSTRAINT "UQ_payment_provider" UNIQUE ("provider_payment_id"),CONSTRAINT "PK_payments" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "payments" ADD CONSTRAINT "FK_payment_booking" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")');
    await queryRunner.query('CREATE TYPE "notification_channel" AS ENUM(\'email\',\'whatsapp\')');
    await queryRunner.query('CREATE TYPE "notification_status" AS ENUM(\'pending\',\'sent\',\'failed\')');
    await queryRunner.query('CREATE TABLE "notification_logs" ("id" uuid NOT NULL DEFAULT gen_random_uuid(),"booking_id" uuid NOT NULL,"channel" "notification_channel" NOT NULL,"status" "notification_status" NOT NULL DEFAULT \'pending\', "from_address" varchar,"provider_message_id" varchar,"error" text,"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),CONSTRAINT "PK_notification_logs" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "notification_logs" ADD CONSTRAINT "FK_notification_booking" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "notification_logs"'); await queryRunner.query('DROP TYPE "notification_status"'); await queryRunner.query('DROP TYPE "notification_channel"');
    await queryRunner.query('DROP TABLE "payments"'); await queryRunner.query('DROP TYPE "payment_status"'); await queryRunner.query('DROP TABLE "bookings"'); await queryRunner.query('DROP TYPE "booking_status"');
    await queryRunner.query('DROP TABLE "fee_settings"'); await queryRunner.query('DROP TABLE "ticket_types"'); await queryRunner.query('DROP TABLE "showtimes"'); await queryRunner.query('DROP TABLE "shows"'); await queryRunner.query('DROP TYPE "show_category"'); await queryRunner.query('DROP TABLE "venues"'); await queryRunner.query('DROP TABLE "cities"');
    await queryRunner.query('ALTER TABLE "users" DROP "refresh_expires_at"'); await queryRunner.query('ALTER TABLE "users" DROP "refresh_token_hash"');
  }
}
