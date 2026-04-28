import { Effect } from "effect";

import { createLocalSessionResolveAuth } from "@repo/auth/adapters/create-local-session-resolve-auth";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import type { DatabaseClient } from "@repo/database/client";
import { findActiveLocalSession } from "@repo/database/queries/find-active-local-session";
import {
  bootstrapLocalIdentity,
  type BootstrapLocalIdentityInput,
} from "@repo/database/transactions/bootstrap-local-identity";

const cliRequest: TransportRequest = {
  method: "GET",
  path: "/cli/setup",
  headers: {},
  cookies: {},
  query: {},
  context: { source: "fond-cli", surface: "cli" },
};

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

export interface SetupArgs {
  readonly household: string;
  readonly name: string;
  readonly email?: string;
  readonly label?: string;
}

export function parseSetupArgs(argv: ReadonlyArray<string>): SetupArgs {
  // Skip runtime path and script path, find args after "setup" command
  const args = [...argv];
  const setupIndex = args.indexOf("setup");
  const relevant = setupIndex >= 0 ? args.slice(setupIndex + 1) : args.slice(2);

  let household: string | undefined;
  let name: string | undefined;
  let email: string | undefined;
  let label: string | undefined;

  for (let i = 0; i < relevant.length; i++) {
    const arg = relevant[i];
    const next = relevant[i + 1];

    switch (arg) {
      case "--household":
        household = next;
        i++;
        break;
      case "--name":
        name = next;
        i++;
        break;
      case "--email":
        email = next;
        i++;
        break;
      case "--label":
        label = next;
        i++;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!household) {
    throw new Error("Missing required argument: --household <name>");
  }
  if (!name) {
    throw new Error("Missing required argument: --name <display-name>");
  }

  return {
    household,
    name,
    ...(email !== undefined ? { email } : {}),
    ...(label !== undefined ? { label } : {}),
  };
}

// ---------------------------------------------------------------------------
// Output formatting
// ---------------------------------------------------------------------------

export interface SetupResult {
  readonly householdId: string;
  readonly householdName: string;
  readonly userId: string;
  readonly displayName: string;
  readonly sessionId: string;
  readonly role: string;
  readonly authenticated: boolean;
}

export function formatSetupResult(result: SetupResult): string {
  const lines = [
    "",
    "Local identity bootstrapped successfully.",
    "",
    `  Household:     ${result.householdName} (${result.householdId})`,
    `  User:          ${result.displayName} (${result.userId})`,
    `  Role:          ${result.role}`,
    `  Session:       ${result.sessionId}`,
    `  Authenticated: ${result.authenticated}`,
    "",
  ];
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Command execution
// ---------------------------------------------------------------------------

export async function executeSetup(
  db: DatabaseClient["db"],
  args: SetupArgs,
): Promise<SetupResult> {
  // 1. Bootstrap identity in a single transaction
  const input: BootstrapLocalIdentityInput = {
    householdName: args.household,
    displayName: args.name,
    email: args.email,
    sessionLabel: args.label,
  };

  const created = await bootstrapLocalIdentity(db, input);

  // 2. Verify the session resolves using the real EGG-96 resolver
  const resolveAuth = createLocalSessionResolveAuth({
    findActiveSession: () => Effect.tryPromise(() => findActiveLocalSession(db)),
  });

  const resolved = await Effect.runPromise(resolveAuth.resolve({ request: cliRequest }));

  if (!resolved.auth.authenticated) {
    throw new Error(
      "Session verification failed: the bootstrapped session did not resolve as authenticated. " +
        "This indicates a bug in the bootstrap transaction or session resolver.",
    );
  }

  return {
    householdId: created.householdId,
    householdName: args.household,
    userId: created.userId,
    displayName: args.name,
    sessionId: created.sessionId,
    role: "owner",
    authenticated: true,
  };
}
