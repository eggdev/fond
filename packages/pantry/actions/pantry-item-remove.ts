import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient } from "@repo/database/client";
import {
  removeIdempotentPantryItemByName,
  RemoveIdempotencyFingerprintMismatchError,
  type IdempotentRemovePantryItemByNameResult,
  type RemoveIdempotentPantryItemByNameInput as RemovePantryItemPersistenceInput,
  type RemovePantryItemByNameResult as RemovePantryItemPersistenceResult,
} from "@repo/database/queries/remove-pantry-item-by-name";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import type { ProblemIssue } from "@repo/runtime/contracts/problem";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { PantryItemRemoveInput } from "@repo/pantry/contracts/pantry-item-remove-input";
import type { PantryItemRemoveResult } from "@repo/pantry/contracts/pantry-item-remove-result";
import { normalizePantryItemName } from "@repo/pantry/domain/normalize-pantry-item-name";

export interface CreatePantryItemRemoveActionOptions {
  readonly connectionString?: string;
  readonly removeItem?: (
    input: RemovePantryItemPersistenceInput,
  ) => Promise<RemovePantryItemPersistenceResult>;
}

const actionName = "pantry.item.remove" as const;
const allowedRemoveRoles = new Set(["owner", "member"]);

const cleanText = (value: string): string => value.trim().replace(/\s+/g, " ");

const cleanOptionalText = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const cleaned = cleanText(value);
  return cleaned.length === 0 ? null : cleaned;
};

const describeInput = (input: unknown): string => {
  if (input === null) {
    return "null";
  }

  if (Array.isArray(input)) {
    return "array";
  }

  return typeof input;
};

const createInvalidInputError = (issues: readonly ProblemIssue[]) =>
  createApplicationProblemError({
    category: "input",
    code: "pantry.item_remove.invalid_input",
    title: "Invalid pantry item remove input.",
    detail: "The pantry item remove payload is invalid.",
    issues,
  });

const requireRemoveRole = (role: string) =>
  allowedRemoveRoles.has(role)
    ? Effect.void
    : Effect.fail(
        createApplicationProblemError({
          category: "authorization",
          code: "pantry.item_remove.unauthorized_role",
          title: "Not authorized to remove pantry items.",
          detail: "The selected household role cannot remove pantry items.",
          metadata: { role },
        }),
      );

interface ValidatedPantryItemRemoveInput {
  readonly name: string;
  readonly normalizedName: string;
  readonly source: string;
  readonly eventTime: Date;
  readonly interactionId: string | null;
}

const readRequiredText = (
  input: Record<string, unknown>,
  fieldName: string,
  issues: ProblemIssue[],
): string => {
  const value = input[fieldName];

  if (value === undefined) {
    issues.push({
      code: "missing_required_field",
      expected: "string",
      message: `Missing required field: ${fieldName}.`,
      path: [fieldName],
      source: "body",
    });
    return "";
  }

  if (typeof value !== "string") {
    issues.push({
      code: "invalid_type",
      expected: "string",
      message: `Expected ${fieldName} to be a string.`,
      path: [fieldName],
      received: describeInput(value),
      source: "body",
    });
    return "";
  }

  const cleaned = cleanText(value);

  if (cleaned.length === 0) {
    issues.push({
      code: "blank",
      expected: "non-empty string",
      message: `${fieldName} cannot be blank.`,
      path: [fieldName],
      source: "body",
    });
  }

  return cleaned;
};

const readOptionalText = (
  input: Record<string, unknown>,
  fieldName: string,
  issues: ProblemIssue[],
): string | null => {
  const value = input[fieldName];

  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    issues.push({
      code: "invalid_type",
      expected: "string",
      message: `Expected ${fieldName} to be a string.`,
      path: [fieldName],
      received: describeInput(value),
      source: "body",
    });
    return null;
  }

  return cleanOptionalText(value);
};

const readEventTime = (
  input: Record<string, unknown>,
  fallbackEventTime: Date,
  issues: ProblemIssue[],
): Date => {
  const value = input.eventTime;

  if (value === undefined) {
    return fallbackEventTime;
  }

  if (typeof value !== "string") {
    issues.push({
      code: "invalid_type",
      expected: "ISO timestamp string",
      message: "Expected eventTime to be an ISO timestamp string.",
      path: ["eventTime"],
      received: describeInput(value),
      source: "body",
    });
    return fallbackEventTime;
  }

  const eventTime = new Date(value);

  if (Number.isNaN(eventTime.getTime())) {
    issues.push({
      code: "invalid_timestamp",
      expected: "ISO timestamp string",
      message: "eventTime must be an ISO timestamp string.",
      path: ["eventTime"],
      received: value,
      source: "body",
    });
  }

  return eventTime;
};

const validateInput = (
  input: PantryItemRemoveInput,
  fallbackEventTime: Date,
): Effect.Effect<ValidatedPantryItemRemoveInput, Error> => {
  const inputRecord = input as unknown as Record<string, unknown>;
  const issues: ProblemIssue[] = [];
  const name = readRequiredText(inputRecord, "name", issues);
  const source = readRequiredText(inputRecord, "source", issues);
  const eventTime = readEventTime(inputRecord, fallbackEventTime, issues);
  const interactionId = readOptionalText(inputRecord, "interactionId", issues);

  if (issues.length > 0) {
    return Effect.fail(createInvalidInputError(issues));
  }

  return Effect.succeed({
    name,
    normalizedName: normalizePantryItemName(name),
    source,
    eventTime,
    interactionId,
  });
};

const persistPantryRemoval = (
  options: CreatePantryItemRemoveActionOptions,
  input: RemovePantryItemPersistenceInput,
) =>
  Effect.tryPromise({
    try: async (): Promise<IdempotentRemovePantryItemByNameResult> => {
      if (options.removeItem) {
        return { result: await options.removeItem(input), replayed: false };
      }

      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });

      try {
        return await removeIdempotentPantryItemByName(client.db, input);
      } finally {
        await client.close();
      }
    },
    catch: (cause) => {
      if (cause instanceof RemoveIdempotencyFingerprintMismatchError) {
        return createApplicationProblemError({
          category: "input",
          code: "idempotency.fingerprint_mismatch",
          title: "Idempotency key already used for a different request.",
          detail: "Reuse an idempotency key only with the exact same pantry item remove payload.",
          retryable: false,
          cause,
        });
      }

      return createApplicationProblemError({
        category: "infrastructure",
        code: "pantry.item_remove.persistence_failed",
        title: "Could not remove pantry item.",
        cause,
      });
    },
  });

const createRequestFingerprint = (input: PantryItemRemoveInput): string => {
  const fingerprintInput = {
    name: typeof input.name === "string" ? cleanText(input.name) : input.name,
    source: typeof input.source === "string" ? cleanText(input.source) : input.source,
    eventTime: input.eventTime ?? null,
    interactionId:
      typeof input.interactionId === "string"
        ? cleanOptionalText(input.interactionId)
        : (input.interactionId ?? null),
  };

  return JSON.stringify(fingerprintInput);
};

const toResult = (
  persistence: IdempotentRemovePantryItemByNameResult,
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly idempotencyKey: string;
  },
): PantryItemRemoveResult => ({
  removed: persistence.result.removed,
  item: persistence.result.item
    ? {
        id: persistence.result.item.id,
        householdId: persistence.result.item.householdId,
        name: persistence.result.item.name,
        normalizedName: persistence.result.item.normalizedName,
        removedAt: persistence.result.item.removedAt.toISOString(),
        removedCorrelationId: persistence.result.item.removedCorrelationId,
      }
    : null,
  provenance: {
    actionName,
    actorId: context.actorId,
    householdId: context.householdId,
    correlationId: context.correlationId,
    idempotency: {
      key: context.idempotencyKey,
      replayed: persistence.replayed,
      persistence: "runtime-local",
      scope: {
        actionName,
        actorId: context.actorId,
        householdId: context.householdId,
      },
    },
  },
});

export const createPantryItemRemoveAction = (options: CreatePantryItemRemoveActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryItemRemoveInput,
    output: {} as PantryItemRemoveResult,
    handler: (input) =>
      Effect.gen(function* () {
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        yield* requireRemoveRole(household.role);
        const validated = yield* validateInput(input, context.clock.now());
        const persistence = yield* persistPantryRemoval(options, {
          householdId: household.householdId,
          normalizedName: validated.normalizedName,
          source: validated.source,
          eventTime: validated.eventTime,
          correlationId: context.request.correlationId,
          interactionId: validated.interactionId,
          actionName,
          actorId: actor.id,
          idempotencyKey: context.idempotency.key,
          requestFingerprint: createRequestFingerprint(input),
        });

        return toResult(persistence, {
          actorId: actor.id,
          householdId: household.householdId,
          correlationId: context.request.correlationId,
          idempotencyKey: context.idempotency.key,
        });
      }),
  });

export const pantryItemRemove = createPantryItemRemoveAction();
