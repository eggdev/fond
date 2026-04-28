import { Effect } from "effect";

import type { ResolvedAuth } from "@repo/auth/contracts/auth-resolution";
import type { ResolveAuth } from "@repo/auth/services/resolve-auth";

export interface LocalSessionRow {
  readonly sessionId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly householdId: string;
  readonly householdName: string;
  readonly role: string;
  readonly activeAt: Date;
}

export interface LocalSessionDeps {
  readonly findActiveSession: () => Effect.Effect<LocalSessionRow | undefined, unknown>;
}

const anonymous: ResolvedAuth = {
  actor: { id: "anonymous", kind: "anonymous" },
  auth: { authenticated: false, claims: {}, provider: "local-session" },
};

export const createLocalSessionResolveAuth = (deps: LocalSessionDeps): ResolveAuth => ({
  resolve: () =>
    deps.findActiveSession().pipe(
      Effect.map((row): ResolvedAuth => {
        if (!row) {
          return anonymous;
        }

        const subject = { id: row.userId, kind: "user" as const };

        return {
          actor: { id: row.userId, kind: "user", subject },
          auth: {
            authenticated: true,
            claims: {},
            provider: "local-session",
            session: { id: row.sessionId, issuedAt: row.activeAt.toISOString() },
            subject,
            household: { householdId: row.householdId, role: row.role },
          },
        };
      }),
    ),
});
