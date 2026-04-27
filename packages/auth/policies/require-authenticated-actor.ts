import { Effect } from "effect";

import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export const requireAuthenticatedActor = (
  actor: Actor,
  auth: AuthContext,
): Effect.Effect<Actor, Error> =>
  auth.authenticated && actor.kind !== "anonymous"
    ? Effect.succeed(actor)
    : Effect.fail(
        createApplicationProblemError({
          category: "auth",
          code: "auth.unauthenticated",
          title: "Authentication required.",
          detail: "An authenticated actor is required for this operation.",
        }),
      );
