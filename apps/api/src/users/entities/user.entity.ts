import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

export enum UserRole {
  CUSTOMER = "customer",
  ADMIN = "admin",
  SUPER_ADMIN = "super_admin",
}

export enum AdminCapability {
  FULL = "full",
  SHOW_CREATE = "show_create",
}

@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 32, unique: true, nullable: true })
  mobile!: string | null;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ name: "password_hash", type: "varchar", length: 255 })
  passwordHash!: string;

  @Column({
    type: "enum",
    enum: UserRole,
    enumName: "user_role",
    default: UserRole.CUSTOMER,
  })
  role!: UserRole;

  @Column({
    name: "admin_capability",
    type: "varchar",
    length: 32,
    default: AdminCapability.FULL,
  })
  adminCapability!: AdminCapability;

  @Column({ name: "refresh_token_hash", type: "varchar", length: 255, nullable: true })
  refreshTokenHash!: string | null;

  @Column({ name: "refresh_expires_at", type: "timestamptz", nullable: true })
  refreshExpiresAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
