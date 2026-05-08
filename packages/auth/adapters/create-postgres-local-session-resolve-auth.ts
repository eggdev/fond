import { Effect } from "effect";

import { createLocalSessionResolveAuth } from "@repo/auth/adapters/create-local-session-resolve-auth";
import { createPostgresLocalSessionStore } from "@repo/auth/persistence/local-session-store";
import type { ResolveAuth } from "@repo/auth/services/resolve-auth";

export interface PostgresLocalSessionResolveAuthOptions {
  readonly connectionString?: string;
}

export const createPostgresLocalSessionResolveAuth = (
  options: PostgresLocalSessionResolveAuthOptions = {},
): ResolveAuth => {
  const store = createPostgresLocalSessionStore({ connectionString: options.connectionString });

  return createLocalSessionResolveAuth({
    findActiveSession: () =>
      Effect.tryPromise({
        try: () => store.findActiveSession(),
        catch: (cause) => cause,
      }),
  });
};
