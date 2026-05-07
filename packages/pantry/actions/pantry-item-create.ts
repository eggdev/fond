import { Effect } from "effect";

import { createDatabaseClient } from "@repo/database/client";
import {
  createIdempotentPantryItem,
  IdempotencyFingerprintMismatchError,
  type CreateIdempotentPantryItemInput as CreatePantryItemPersistenceInput,
  type IdempotentPantryItemPersistenceResult,
  type PantryItemPersistenceRow,
} from "@repo/database/queries/create-pantry-item";
import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import type { ProblemIssue } from "@repo/runtime/contracts/problem";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";
import type { PantryItemCreateResult } from "@repo/pantry/contracts/pantry-item-create-result";
import { estimateExpirationForPantryItem } from "@repo/pantry/domain/pantry-freshness";
import { normalizePantryItemName } from "@repo/pantry/domain/normalize-pantry-item-name";

export interface CreatePantryItemCreateActionOptions {
  readonly connectionString?: string;
  readonly createItem?: (
    input: CreatePantryItemPersistenceInput,
  ) => Promise<PantryItemPersistenceRow>;
}

const actionName = "pantry.item.create" as const;

const cleanText = (value: string): string => value.trim().replace(/\s+/g, " ");

const cleanOptionalText = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const cleaned = cleanText(value);
  return cleaned.length === 0 ? null : cleaned;
};

const allowedCreateRoles = new Set(["owner", "member"]);

const requireCreateRole = (role: string) =>
  allowedCreateRoles.has(role)
    ? Effect.void
    : Effect.fail(
        createApplicationProblemError({
          category: "authorization",
          code: "pantry.item_create.unauthorized_role",
          title: "Not authorized to create pantry items.",
          detail: "The selected household role cannot create pantry items.",
          metadata: {
            role,
          },
        }),
      );

interface ValidatedPantryItemCreateInput {
  readonly name: string;
  readonly normalizedName: string;
  readonly category: string | null;
  readonly quantityEstimate: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime: Date;
  readonly estimatedExpirationAt: Date | null;
  readonly interactionId: string | null;
}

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
    code: "pantry.item_create.invalid_input",
    title: "Invalid pantry item create input.",
    detail: "The pantry item create payload is invalid.",
    issues,
  });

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

const readConfidence = (input: Record<string, unknown>, issues: ProblemIssue[]): number => {
  const value = input.confidence;

  if (value === undefined) {
    issues.push({
      code: "missing_required_field",
      expected: "number",
      message: "Missing required field: confidence.",
      path: ["confidence"],
      source: "body",
    });
    return Number.NaN;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    issues.push({
      code: "invalid_type",
      expected: "number",
      message: "Expected confidence to be a finite number.",
      path: ["confidence"],
      received: describeInput(value),
      source: "body",
    });
    return Number.NaN;
  }

  if (value < 0 || value > 1) {
    issues.push({
      code: "out_of_range",
      expected: "0 <= confidence <= 1",
      message: "confidence must be between 0 and 1.",
      path: ["confidence"],
      received: String(value),
      source: "body",
    });
  }

  return value;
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
  input: PantryItemCreateInput,
  fallbackEventTime: Date,
): Effect.Effect<ValidatedPantryItemCreateInput, Error> => {
  const inputRecord = input as unknown as Record<string, unknown>;
  const issues: ProblemIssue[] = [];
  const name = readRequiredText(inputRecord, "name", issues);
  const source = readRequiredText(inputRecord, "source", issues);
  const confidence = readConfidence(inputRecord, issues);
  const eventTime = readEventTime(inputRecord, fallbackEventTime, issues);
  const category = readOptionalText(inputRecord, "category", issues);
  const quantityEstimate = readOptionalText(inputRecord, "quantityEstimate", issues);
  const interactionId = readOptionalText(inputRecord, "interactionId", issues);

  if (issues.length > 0) {
    return Effect.fail(createInvalidInputError(issues));
  }

  return Effect.succeed({
    name,
    normalizedName: normalizePantryItemName(name),
    category,
    quantityEstimate,
    confidence,
    source,
    eventTime,
    estimatedExpirationAt: estimateExpirationForPantryItem(category, eventTime),
    interactionId,
  });
};

const persistPantryItem = (
  options: CreatePantryItemCreateActionOptions,
  input: CreatePantryItemPersistenceInput,
) =>
  Effect.tryPromise({
    try: async (): Promise<IdempotentPantryItemPersistenceResult> => {
      if (options.createItem) {
        return { row: await options.createItem(input), replayed: false };
      }

      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });

      try {
        return await createIdempotentPantryItem(client.db, input);
      } finally {
        await client.close();
      }
    },
    catch: (cause) => {
      if (cause instanceof IdempotencyFingerprintMismatchError) {
        return createApplicationProblemError({
          category: "input",
          code: "idempotency.fingerprint_mismatch",
          title: "Idempotency key already used for a different request.",
          detail: "Reuse an idempotency key only with the exact same pantry item create payload.",
          retryable: false,
          cause,
        });
      }

      return createApplicationProblemError({
        category: "infrastructure",
        code: "pantry.item_create.persistence_failed",
        title: "Could not create pantry item.",
        cause,
      });
    },
  });

const createRequestFingerprint = (input: PantryItemCreateInput): string => {
  const fingerprintInput = {
    name: typeof input.name === "string" ? cleanText(input.name) : input.name,
    category:
      typeof input.category === "string"
        ? cleanOptionalText(input.category)
        : (input.category ?? null),
    quantityEstimate:
      typeof input.quantityEstimate === "string"
        ? cleanOptionalText(input.quantityEstimate)
        : (input.quantityEstimate ?? null),
    confidence: input.confidence,
    source: typeof input.source === "string" ? cleanText(input.source) : input.source,
    eventTime: input.eventTime ?? null,
    estimatedExpirationAt:
      typeof input.category === "string" && typeof input.eventTime === "string"
        ? estimateExpirationForPantryItem(
            cleanOptionalText(input.category),
            new Date(input.eventTime),
          )?.toISOString()
        : null,
    interactionId:
      typeof input.interactionId === "string"
        ? cleanOptionalText(input.interactionId)
        : (input.interactionId ?? null),
  };

  return JSON.stringify(fingerprintInput);
};

const toResult = (
  row: PantryItemPersistenceRow,
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly idempotencyKey: string;
    readonly replayed: boolean;
  },
): PantryItemCreateResult => ({
  item: {
    id: row.id,
    householdId: row.householdId,
    name: row.name,
    normalizedName: row.normalizedName,
    category: row.category,
    quantityEstimate: row.quantityEstimate,
    confidence: row.confidence,
    source: row.source,
    eventTime: row.eventTime.toISOString(),
    estimatedExpirationAt: row.estimatedExpirationAt?.toISOString() ?? null,
    insertedAt: row.insertedAt.toISOString(),
    correlationId: row.correlationId,
    interactionId: row.interactionId,
  },
  provenance: {
    actionName,
    actorId: context.actorId,
    householdId: context.householdId,
    correlationId: context.correlationId,
    idempotency: {
      key: context.idempotencyKey,
      replayed: context.replayed,
      persistence: "runtime-local",
      scope: {
        actionName,
        actorId: context.actorId,
        householdId: context.householdId,
      },
    },
  },
});

export const createPantryItemCreateAction = (options: CreatePantryItemCreateActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryItemCreateInput,
    output: {} as PantryItemCreateResult,
    handler: (input) =>
      Effect.gen(function* () {
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        yield* requireCreateRole(household.role);
        const validated = yield* validateInput(input, context.clock.now());
        const persistence = yield* persistPantryItem(options, {
          ...validated,
          actionName,
          actorId: actor.id,
          householdId: household.householdId,
          idempotencyKey: context.idempotency.key,
          requestFingerprint: createRequestFingerprint(input),
          correlationId: context.request.correlationId,
        });

        return toResult(persistence.row, {
          actorId: actor.id,
          correlationId: context.request.correlationId,
          householdId: household.householdId,
          idempotencyKey: context.idempotency.key,
          replayed: persistence.replayed,
        });
      }),
  });

export const pantryItemCreate = createPantryItemCreateAction();
