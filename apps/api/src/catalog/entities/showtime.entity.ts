import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, JoinColumn } from "typeorm";
import { Show } from "./show.entity";
@Entity({ name: "showtimes" })
export class Showtime {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "show_id" }) showId!: string;
  @ManyToOne(() => Show, { eager: true }) @JoinColumn({ name: "show_id" }) show!: Show;
  @Column({ name: "starts_at", type: "timestamptz" }) startsAt!: Date;
  @Column({ name: "ends_at", type: "timestamptz", nullable: true }) endsAt!: Date | null;
  @Column({ default: true }) active!: boolean;
}
