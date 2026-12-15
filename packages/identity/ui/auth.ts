import type {
  AuthResult,
  AuthUser,
  HouseholdInfo,
  JoinHouseholdResult,
  SignInInput,
  SignUpInput,
} from '@repo/identity/types/auth';
import { Context, Effect, Layer, Option } from 'effect';

/**
 * Client-side authentication boundary. Platform apps provide the live HTTP
 * implementation from `@repo/identity/runtime/auth-client`; tests and native
 * shells can provide an in-memory or no-op Layer.
 */
export class AuthClient extends Context.Service<
  AuthClient,
  {
    readonly getSession: () => Effect.Effect<Option.Option<AuthUser>>;
    readonly signUp: (input: SignUpInput) => Effect.Effect<AuthResult>;
    readonly signIn: (input: SignInInput) => Effect.Effect<AuthResult>;
    readonly isAppleAvailable: () => Effect.Effect<boolean>;
    readonly signInWithApple: () => Effect.Effect<AuthResult>;
    readonly signOut: () => Effect.Effect<void>;
    readonly getHouseholdInfo: () => Effect.Effect<Option.Option<HouseholdInfo>>;
    readonly joinHousehold: (inviteCode: string) => Effect.Effect<JoinHouseholdResult>;
  }
>()('identity/AuthClient') {}

/** No-op client used by tests or shells that have no mounted auth transport. */
export const AuthClientNoop = Layer.succeed(AuthClient)({
  getSession: () => Effect.succeed(Option.none()),
  signUp: () =>
    Effect.succeed({ ok: false, message: 'Sign-up is not configured in this environment.' }),
  signIn: () =>
    Effect.succeed({ ok: false, message: 'Sign-in is not configured in this environment.' }),
  isAppleAvailable: () => Effect.succeed(false),
  signInWithApple: () =>
    Effect.succeed({
      ok: false,
      message: 'Sign in with Apple is not configured in this environment.',
    }),
  signOut: () => Effect.void,
  getHouseholdInfo: () => Effect.succeed(Option.none()),
  joinHousehold: () =>
    Effect.succeed({
      ok: false,
      message: 'Household invites are not configured in this environment.',
    }),
});
