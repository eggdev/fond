import { Effect } from "effect";

import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { HouseholdContext } from "@repo/auth/contracts/household-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export const requireHouseholdContext = (
  auth: AuthContext,
): Effect.Effect<HouseholdContext, Error> =>
  auth.household !== undefined
    ? Effect.succeed(auth.household)
    : Effect.fail(
        createApplicationProblemError({
          category: "authorization",
          code: "auth.missing_household_context",
          title: "Household context required.",
          detail: "A selected household is required for this operation.",
        }),
      );
