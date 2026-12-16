import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../../users/entities/user.entity";
import { OAuthHandoff } from "./oauth-handoff.entity";
import { OAuthClient } from "./oauth-client";
import { SocialAuthService } from "./social-account.service";
import { UserIdentity } from "./user-identity.entity";

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([User, UserIdentity, OAuthHandoff])],
  providers: [OAuthClient, SocialAuthService],
  exports: [SocialAuthService],
})
export class SocialAuthModule {}
