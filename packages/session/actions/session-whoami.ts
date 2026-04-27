import { Effect } from "effect";

import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import type { SessionWhoamiResult } from "@repo/session/contracts/session-whoami-result";

export const sessionWhoami = defineAction({
  name: "session.whoami",
  kind: "atomic",
  visibility: "public",
  transactional: false,
  capabilities: [] as const,
  input: {} as Record<string, never>,
  output: {} as SessionWhoamiResult,
  handler: () =>
    Effect.gen(function* () {
      const context = yield* getActionContext();

      return {
        authenticated: context.auth.authenticated,
        actor: context.actor,
        claims: context.auth.claims,
        ...(context.auth.household === undefined ? {} : { household: context.auth.household }),
        ...(context.auth.onBehalfOf === undefined ? {} : { onBehalfOf: context.auth.onBehalfOf }),
        ...(context.auth.session === undefined ? {} : { session: context.auth.session }),
        ...(context.auth.subject === undefined ? {} : { subject: context.auth.subject }),
      };
    }),
});
