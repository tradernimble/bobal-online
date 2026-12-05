import { Column, CreateDateColumn, Entity, ManyToOne, JoinColumn, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Booking } from "../../bookings/entities/booking.entity";
export enum NotificationChannel { EMAIL="email", WHATSAPP="whatsapp" }
export enum NotificationStatus { PENDING="pending", SENT="sent", FAILED="failed" }
@Entity({ name: "notification_logs" })
export class NotificationLog {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "booking_id" }) bookingId!: string;
  @ManyToOne(() => Booking) @JoinColumn({ name: "booking_id" }) booking!: Booking;
  @Column({ type: "enum", enum: NotificationChannel, enumName: "notification_channel" }) channel!: NotificationChannel;
  @Column({ type: "enum", enum: NotificationStatus, enumName: "notification_status", default: NotificationStatus.PENDING }) status!: NotificationStatus;
  @Column({ name: "from_address", type: "varchar", nullable: true }) fromAddress!: string | null;
  @Column({ name: "provider_message_id", type: "varchar", nullable: true }) providerMessageId!: string | null;
  @Column({ type: "text", nullable: true }) error!: string | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
