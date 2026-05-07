import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryItemConsumeRoute } from "@/routes/pantry-item-consume-route";
import type { PantryItemConsumeInput } from "@repo/pantry/contracts/pantry-item-consume-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-consume",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-idempotency-key": "idem-api-consume",
  "x-request-id": "request-api-consume",
  "x-received-at": "2026-05-06T12:00:00.000Z",
};

describe("POST /pantry/items/consume", () => {
  test("maps used/discarded request body and auth context through pantry.item.consume", async () => {
    const route = createPantryItemConsumeRoute({
      action: defineAction({
        name: "pantry.item.consume",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryItemConsumeInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly idempotencyKey: string;
          readonly input: PantryItemConsumeInput;
        },
        handler: (input) =>
          Effect.gen(function* () {
            const context = yield* getActionContext();
            return {
              actorId: context.actor.id,
              correlationId: context.request.correlationId,
              householdId: context.auth.household?.householdId,
              idempotencyKey: context.idempotency.key,
              input,
            };
          }),
      }),
    });

    const response = await createHonoApiApp({ allowDevAuth: true, routes: [route] }).request(
      "/pantry/items/consume",
      {
        method: "POST",
        headers: validHeaders,
        body: JSON.stringify({
          name: "Chicken thighs",
          reason: "used",
          source: "cli",
          eventTime: "2026-05-06T12:00:00.000Z",
          interactionId: "interaction-use",
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-consume",
      householdId: "hh-api",
      idempotencyKey: "idem-api-consume",
      input: {
        name: "Chicken thighs",
        reason: "used",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
        interactionId: "interaction-use",
      },
    });
  });
});
