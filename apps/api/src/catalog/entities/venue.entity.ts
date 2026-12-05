import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, JoinColumn } from "typeorm";
import { City } from "./city.entity";
@Entity({ name: "venues" })
export class Venue {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ length: 255 }) name!: string;
  @Column({ type: "text", nullable: true }) address!: string | null;
  @Column({ name: "city_id" }) cityId!: string;
  @ManyToOne(() => City, { eager: true }) @JoinColumn({ name: "city_id" }) city!: City;
  @Column({ default: true }) active!: boolean;
}
