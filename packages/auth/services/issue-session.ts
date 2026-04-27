import { Context, type Effect } from "effect";

import type { IssuedSession, IssueSessionInput } from "@repo/auth/contracts/auth-resolution";

export interface IssueSession {
  readonly issue: (input: IssueSessionInput) => Effect.Effect<IssuedSession>;
}

export const IssueSession = Context.GenericTag<IssueSession>("@repo/auth/IssueSession");
