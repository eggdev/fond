import { describe, expect, test } from "bun:test";

import { validateBootstrapInput } from "@repo/database/transactions/bootstrap-local-identity";

// ---------------------------------------------------------------------------
// Pure validation tests — no DB required
// ---------------------------------------------------------------------------

describe("validateBootstrapInput", () => {
  test("returns no errors for valid input", () => {
    const errors = validateBootstrapInput({
      householdName: "The Eggers",
      displayName: "Brendan",
    });
    expect(errors).toEqual([]);
  });

  test("returns no errors when optional fields are provided", () => {
    const errors = validateBootstrapInput({
      householdName: "The Eggers",
      displayName: "Brendan",
      email: "b@example.com",
      sessionLabel: "dev-laptop",
    });
    expect(errors).toEqual([]);
  });

  test("returns error for empty household name", () => {
    const errors = validateBootstrapInput({
      householdName: "",
      displayName: "Brendan",
    });
    expect(errors).toContainEqual("Household name must not be empty.");
  });

  test("returns error for whitespace-only household name", () => {
    const errors = validateBootstrapInput({
      householdName: "   ",
      displayName: "Brendan",
    });
    expect(errors).toContainEqual("Household name must not be empty.");
  });

  test("returns error for empty display name", () => {
    const errors = validateBootstrapInput({
      householdName: "The Eggers",
      displayName: "",
    });
    expect(errors).toContainEqual("Display name must not be empty.");
  });

  test("returns error for whitespace-only display name", () => {
    const errors = validateBootstrapInput({
      householdName: "The Eggers",
      displayName: "   ",
    });
    expect(errors).toContainEqual("Display name must not be empty.");
  });

  test("returns error for empty email when provided", () => {
    const errors = validateBootstrapInput({
      householdName: "The Eggers",
      displayName: "Brendan",
      email: "",
    });
    expect(errors).toContainEqual("Email, when provided, must not be empty.");
  });

  test("returns multiple errors when multiple fields are invalid", () => {
    const errors = validateBootstrapInput({
      householdName: "",
      displayName: "",
      email: "",
    });
    expect(errors).toHaveLength(3);
  });
});

// ---------------------------------------------------------------------------
// Integration test gaps (documented, not implemented)
// ---------------------------------------------------------------------------
//
// The following scenarios require a real Postgres instance and are NOT covered
// by these pure unit tests:
//
// 1. Transaction atomicity: if any INSERT fails (e.g. constraint violation),
//    the entire transaction rolls back — no partial state is created.
//
// 2. Session deactivation: previously active sessions have their `active_at`
//    set to NULL before the new session is created.
//
// 3. Round-trip verification: calling `findActiveLocalSession` after
//    `bootstrapLocalIdentity` returns the correct joined row.
//
// 4. Full setup → whoami flow: the session resolver produces authenticated
//    state from the bootstrapped data.
//
// See docs/development/database.md for the integration testing policy.
// ---------------------------------------------------------------------------
