import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Showtime } from "../../catalog/entities/showtime.entity";
import { TicketType } from "../../catalog/entities/ticket-type.entity";
export enum BookingStatus { PENDING="pending_payment", CONFIRMED="confirmed", CANCELLED="cancelled", EXPIRED="expired", FAILED="failed" }
@Entity({ name: "bookings" })
export class Booking {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "user_id", type: "uuid", nullable: true }) userId!: string | null;
  @ManyToOne(() => User, { nullable: true }) @JoinColumn({ name: "user_id" }) user!: User | null;
  @Column({ name: "showtime_id" }) showtimeId!: string;
  @ManyToOne(() => Showtime, { eager: true }) @JoinColumn({ name: "showtime_id" }) showtime!: Showtime;
  @Column({ name: "ticket_type_id" }) ticketTypeId!: string;
  @ManyToOne(() => TicketType, { eager: true }) @JoinColumn({ name: "ticket_type_id" }) ticketType!: TicketType;
  @Column({ name: "attendee_name" }) attendeeName!: string;
  @Column({ name: "attendee_mobile" }) attendeeMobile!: string;
  @Column({ name: "attendee_email", type: "varchar", nullable: true }) attendeeEmail!: string | null;
  @Column({ type: "int" }) quantity!: number;
  @Column({ name: "ticket_total_paise", type: "bigint" }) ticketTotalPaise!: string;
  @Column({ name: "platform_fee_paise", type: "int" }) platformFeePaise!: number;
  @Column({ name: "gst_paise", type: "int" }) gstPaise!: number;
  @Column({ name: "total_paise", type: "bigint" }) totalPaise!: string;
  @Column({ name: "ticket_reference", type: "varchar", nullable: true, unique: true }) ticketReference!: string | null;
  @Column({ type: "enum", enum: BookingStatus, enumName: "booking_status", default: BookingStatus.PENDING }) status!: BookingStatus;
  @Column({ name: "hold_expires_at", type: "timestamptz" }) holdExpiresAt!: Date;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
