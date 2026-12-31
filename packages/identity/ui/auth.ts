import type {
  AuthResult,
  AuthUser,
  SavedProfile,
  SignInInput,
  SignUpInput,
} from '@repo/identity/types/auth';
import { Context, Effect, Layer, Option } from 'effect';

export type SessionCheckResult = {
  readonly user: Option.Option<AuthUser>;
  readonly authRequired: boolean;
};

/**
 * Client-side authentication boundary. Platform apps provide the live HTTP
 * implementation from `@repo/identity/runtime/auth-client`; tests and native
 * shells can provide an in-memory or no-op Layer.
 */
export class AuthClient extends Context.Service<
  AuthClient,
  {
    readonly getSession: () => Effect.Effect<Option.Option<AuthUser>>;
    readonly getSessionState?: () => Effect.Effect<SessionCheckResult>;
    readonly signUp: (input: SignUpInput) => Effect.Effect<AuthResult>;
    readonly signIn: (input: SignInInput) => Effect.Effect<AuthResult>;
    readonly signOut: () => Effect.Effect<void>;
    readonly listProfiles?: () => Effect.Effect<ReadonlyArray<SavedProfile>>;
    readonly switchProfile?: (userId: string) => Effect.Effect<AuthResult>;
    readonly removeProfile?: (userId: string) => Effect.Effect<void>;
    readonly restartSync?: () => Effect.Effect<void>;
  }
>()('identity/AuthClient') {}

/** No-op client used by tests or shells that have no mounted auth transport. */
export const AuthClientNoop = Layer.succeed(AuthClient)({
  getSession: () => Effect.succeed(Option.none()),
  getSessionState: () => Effect.succeed({ user: Option.none(), authRequired: false }),
  signUp: () =>
    Effect.succeed({ ok: false, message: 'Sign-up is not configured in this environment.' }),
  signIn: () =>
    Effect.succeed({ ok: false, message: 'Sign-in is not configured in this environment.' }),
  signOut: () => Effect.void,
  listProfiles: () => Effect.succeed([]),
  switchProfile: () =>
    Effect.succeed({
      ok: false,
      message: 'Profile switching is not configured in this environment.',
    }),
  removeProfile: () => Effect.void,
  restartSync: () => Effect.void,
});
