import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, JoinColumn } from "typeorm";
import { Venue } from "./venue.entity";
export enum ShowCategory { THEATRES="theatres", MOVIES="movies", ECO_RETREAT="eco-retreats", RESORTS="resorts", WATER="water" }
@Entity({ name: "shows" })
export class Show {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ length: 255 }) title!: string;
  @Column({ type: "enum", enum: ShowCategory, enumName: "show_category" }) category!: ShowCategory;
  @Column({ type: "text", nullable: true }) description!: string | null;
  @Column({ name: "media_url", type: "varchar", nullable: true }) mediaUrl!: string | null;
  @Column({ name: "venue_id" }) venueId!: string;
  @ManyToOne(() => Venue, { eager: true }) @JoinColumn({ name: "venue_id" }) venue!: Venue;
  @Column({ default: false }) published!: boolean;
}
