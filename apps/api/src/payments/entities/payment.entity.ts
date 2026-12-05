import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Booking } from "../../bookings/entities/booking.entity";
export enum PaymentStatus { CREATED="created", AUTHORIZED="authorized", CAPTURED="captured", FAILED="failed" }
@Entity({ name: "payments" })
export class Payment {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "booking_id" }) bookingId!: string;
  @ManyToOne(() => Booking) @JoinColumn({ name: "booking_id" }) booking!: Booking;
  @Column({ name: "provider_order_id", type: "varchar", nullable: true, unique: true }) providerOrderId!: string | null;
  @Column({ name: "provider_payment_id", type: "varchar", nullable: true, unique: true }) providerPaymentId!: string | null;
  @Column({ name: "signature", type: "varchar", nullable: true }) signature!: string | null;
  @Column({ name: "amount_paise", type: "bigint" }) amountPaise!: string;
  @Column({ type: "enum", enum: PaymentStatus, enumName: "payment_status", default: PaymentStatus.CREATED }) status!: PaymentStatus;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
