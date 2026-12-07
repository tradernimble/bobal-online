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
  /** Public paths of uploaded images, in display order. The first entry is the card image. */
  @Column({ name: "media_urls", type: "text", array: true, default: () => "'{}'" })
  mediaUrls!: string[];
  @Column({ name: "venue_id" }) venueId!: string;
  @ManyToOne(() => Venue, { eager: true }) @JoinColumn({ name: "venue_id" }) venue!: Venue;
  @Column({ default: false }) published!: boolean;
}
