import { Context, type Effect, Option } from "effect";

import type { AuthSubject } from "@repo/auth/contracts/auth-subject";

export interface GetCurrentSubject {
  readonly getCurrentSubject: () => Effect.Effect<Option.Option<AuthSubject>>;
}

export const GetCurrentSubject = Context.GenericTag<GetCurrentSubject>(
  "@repo/auth/GetCurrentSubject",
);
