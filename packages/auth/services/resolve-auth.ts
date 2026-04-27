import { Context, type Effect } from "effect";

import type { AuthResolutionInput, ResolvedAuth } from "@repo/auth/contracts/auth-resolution";

export interface ResolveAuth {
  readonly resolve: (input: AuthResolutionInput) => Effect.Effect<ResolvedAuth, unknown>;
}

export const ResolveAuth = Context.GenericTag<ResolveAuth>("@repo/auth/ResolveAuth");
