import { describe, expect, test } from "bun:test";

import { formatSetupResult, parseSetupArgs } from "@/commands/setup";

// ---------------------------------------------------------------------------
// parseSetupArgs — pure parsing tests
// ---------------------------------------------------------------------------

describe("parseSetupArgs", () => {
  test("parses required arguments", () => {
    const result = parseSetupArgs([
      "bun",
      "cli.ts",
      "setup",
      "--household",
      "The Eggers",
      "--name",
      "Brendan",
    ]);

    expect(result).toEqual({
      household: "The Eggers",
      name: "Brendan",
    });
  });

  test("parses all arguments including optional ones", () => {
    const result = parseSetupArgs([
      "bun",
      "cli.ts",
      "setup",
      "--household",
      "The Eggers",
      "--name",
      "Brendan",
      "--email",
      "b@example.com",
      "--label",
      "dev-laptop",
    ]);

    expect(result).toEqual({
      household: "The Eggers",
      name: "Brendan",
      email: "b@example.com",
      label: "dev-laptop",
    });
  });

  test("throws for missing --household", () => {
    expect(() => parseSetupArgs(["bun", "cli.ts", "setup", "--name", "Brendan"])).toThrow(
      "Missing required argument: --household",
    );
  });

  test("throws for missing --name", () => {
    expect(() => parseSetupArgs(["bun", "cli.ts", "setup", "--household", "The Eggers"])).toThrow(
      "Missing required argument: --name",
    );
  });

  test("throws for unknown argument", () => {
    expect(() =>
      parseSetupArgs([
        "bun",
        "cli.ts",
        "setup",
        "--household",
        "The Eggers",
        "--name",
        "Brendan",
        "--unknown",
        "value",
      ]),
    ).toThrow("Unknown argument: --unknown");
  });

  test("handles arguments in any order", () => {
    const result = parseSetupArgs([
      "bun",
      "cli.ts",
      "setup",
      "--name",
      "Brendan",
      "--email",
      "b@example.com",
      "--household",
      "The Eggers",
    ]);

    expect(result).toEqual({
      household: "The Eggers",
      name: "Brendan",
      email: "b@example.com",
    });
  });
});

// ---------------------------------------------------------------------------
// formatSetupResult — pure formatting tests
// ---------------------------------------------------------------------------

describe("formatSetupResult", () => {
  test("formats a successful setup result", () => {
    const output = formatSetupResult({
      householdId: "hh-id-123",
      householdName: "The Eggers",
      userId: "user-id-456",
      displayName: "Brendan",
      sessionId: "sess-id-789",
      role: "owner",
      authenticated: true,
    });

    expect(output).toContain("Local identity bootstrapped successfully.");
    expect(output).toContain("The Eggers (hh-id-123)");
    expect(output).toContain("Brendan (user-id-456)");
    expect(output).toContain("owner");
    expect(output).toContain("sess-id-789");
    expect(output).toContain("Authenticated: true");
  });
});

// ---------------------------------------------------------------------------
// Integration test gaps (documented, not implemented)
// ---------------------------------------------------------------------------
//
// The following scenarios require a real Postgres instance:
//
// 1. executeSetup end-to-end: bootstrap → findActiveLocalSession → resolve
//    produces an authenticated SetupResult.
//
// 2. Session deactivation: running setup twice results in only the latest
//    session being active.
//
// 3. Error propagation: invalid DB state (e.g. connection failure) surfaces
//    a meaningful error message.
//
// See docs/development/database.md for the integration testing policy.
// ---------------------------------------------------------------------------
