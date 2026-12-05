import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
@Entity({ name: "fee_settings" })
export class FeeSetting {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "platform_fee_paise", type: "int", default: 0 }) platformFeePaise!: number;
  @Column({ name: "gst_basis_points", type: "int", default: 1800 }) gstBasisPoints!: number;
  @Column({ default: true }) active!: boolean;
}
