import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireClaim } from "@repo/auth/policies/require-claim";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";

describe("auth policies", () => {
  test("requireAuthenticatedActor accepts authenticated non-anonymous actors", async () => {
    const actor = {
      id: "user-1",
      kind: "user" as const,
      subject: {
        id: "user-1",
        kind: "user" as const,
      },
    };

    const auth = {
      authenticated: true,
      claims: {
        role: "admin",
      },
      subject: {
        id: "user-1",
        kind: "user" as const,
      },
    };

    const result = await Effect.runPromise(requireAuthenticatedActor(actor, auth));

    expect(result).toEqual(actor);
  });

  test("requireAuthenticatedActor rejects anonymous actors", async () => {
    const exit = await Effect.runPromiseExit(
      requireAuthenticatedActor(
        {
          id: "anonymous",
          kind: "anonymous",
        },
        {
          authenticated: false,
          claims: {},
        },
      ),
    );

    expect(exit._tag).toBe("Failure");
  });

  test("requireClaim reads a present claim", async () => {
    const claim = await Effect.runPromise(
      requireClaim(
        {
          authenticated: true,
          claims: {
            role: "admin",
          },
        },
        "role",
      ),
    );

    expect(claim).toBe("admin");
  });

  test("requireClaim rejects missing claims", async () => {
    const exit = await Effect.runPromiseExit(
      requireClaim(
        {
          authenticated: true,
          claims: {},
        },
        "role",
      ),
    );

    expect(exit._tag).toBe("Failure");
  });

  test("requireHouseholdContext returns household when present", async () => {
    const household = { householdId: "hh-1", role: "member" };

    const result = await Effect.runPromise(
      requireHouseholdContext({
        authenticated: true,
        claims: {},
        household,
      }),
    );

    expect(result).toEqual(household);
  });

  test("requireHouseholdContext fails when household is absent", async () => {
    const exit = await Effect.runPromiseExit(
      requireHouseholdContext({
        authenticated: true,
        claims: {},
      }),
    );

    expect(exit._tag).toBe("Failure");
  });
});
