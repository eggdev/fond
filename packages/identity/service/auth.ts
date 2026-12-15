import type { RequestHeaders } from '@repo/identity/service/actors';
import type { Actor } from '@repo/identity/types/actor';
import type { HouseholdInfo, JoinHouseholdResult } from '@repo/identity/types/auth';
import { Context } from 'effect';
import type { Effect, Option } from 'effect';

/**
 * The sign-in service exposed by `packages/identity`. Keeps HTTP auth handling
 * and session lookup behind an Effect service boundary so callers never import
 * an auth vendor directly.
 */
export class Auth extends Context.Service<
  Auth,
  {
    readonly handleRequest: (request: Request) => Effect.Effect<Response, unknown>;
    readonly sessionFromHeaders: (
      headers: RequestHeaders,
    ) => Effect.Effect<Option.Option<Actor>, unknown>;
    readonly householdInfo: (actor: Actor) => Effect.Effect<HouseholdInfo, unknown>;
    readonly joinHousehold: (
      userId: string,
      inviteCode: string,
    ) => Effect.Effect<JoinHouseholdResult, unknown>;
    readonly appleWebEnabled: boolean;
  }
>()('identity/Auth') {}
