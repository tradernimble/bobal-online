import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, JoinColumn } from "typeorm";
import { Showtime } from "./showtime.entity";
@Entity({ name: "ticket_types" })
export class TicketType {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "showtime_id" }) showtimeId!: string;
  @ManyToOne(() => Showtime) @JoinColumn({ name: "showtime_id" }) showtime!: Showtime;
  @Column({ length: 100 }) name!: string;
  @Column({ name: "price_paise", type: "bigint" }) pricePaise!: string;
  @Column({ type: "int" }) inventory!: number;
  @Column({ type: "int", default: 0 }) remaining!: number;
  @Column({ default: true }) active!: boolean;
}
