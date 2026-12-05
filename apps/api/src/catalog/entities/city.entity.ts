import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
@Entity({ name: "cities" })
export class City {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ length: 100, unique: true }) name!: string;
  @Column({ length: 100, unique: true }) slug!: string;
  @Column({ default: true }) active!: boolean;
}
