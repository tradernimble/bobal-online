import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { User } from "../../users/entities/user.entity";

export type SocialProvider = "google" | "facebook";

@Entity({ name: "social_identities" })
@Unique("UQ_social_identities_provider_subject", ["provider", "subject"])
@Unique("UQ_social_identities_user_provider", ["userId", "provider"])
export class UserIdentity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 32 })
  provider!: SocialProvider;

  @Column({ type: "varchar", length: 255 })
  subject!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
