import { Context, type Effect } from "effect";

import type { RevokeSessionInput } from "@repo/auth/contracts/auth-resolution";

export interface RevokeSession {
  readonly revoke: (input: RevokeSessionInput) => Effect.Effect<void>;
}

export const RevokeSession = Context.GenericTag<RevokeSession>("@repo/auth/RevokeSession");
