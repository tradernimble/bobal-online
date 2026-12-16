export { SocialAuthModule } from "./social-auth.module";
export {
  IdentityConflictError,
  SocialAuthService,
  SocialSignInRefusedError,
  UnverifiedEmailError,
  SOCIAL_SIGN_IN_REFUSED,
} from "./social-account.service";
export type { SocialCallbackResult, SocialErrorCode } from "./social-account.service";
export { SocialAuthService as SocialAccountService } from "./social-account.service";
