import { Effect } from "effect";

import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export const requireClaim = (auth: AuthContext, claim: string): Effect.Effect<unknown, Error> =>
  claim in auth.claims
    ? Effect.succeed(auth.claims[claim])
    : Effect.fail(
        createApplicationProblemError({
          category: "authorization",
          code: "auth.missing_claim",
          title: "Missing required claim.",
          detail: `Missing required claim: ${claim}.`,
          metadata: {
            claim,
          },
        }),
      );
