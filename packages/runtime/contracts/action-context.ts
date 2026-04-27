import type { Effect } from "effect";

import type { ActionSurface } from "@repo/action-intent/contracts/action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type {
  StructuredLogEntry,
  StructuredLogger,
} from "@repo/observability/contracts/structured-log";

export type ActionCapabilityName = string;

export interface ActionRequestMetadata {
  readonly id: string;
  readonly correlationId: string;
  readonly causationId?: string;
  readonly surface: ActionSurface;
  readonly source: string;
  readonly receivedAt: string;
}

export type ActionLogger = StructuredLogger;

export interface ActionTracer {
  readonly span: <A, E, R>(
    name: string,
    effect: Effect.Effect<A, E, R>,
    attributes?: Record<string, unknown>,
  ) => Effect.Effect<A, E, R>;
}

export interface ActionClock {
  readonly now: () => Date;
}

export interface ActionIdempotency {
  readonly key: string;
  readonly replayed: boolean;
}

export type ActionLogEntry = StructuredLogEntry;

export interface ActionEvent<EventName extends string = string, Payload = unknown> {
  readonly name: EventName;
  readonly payload: Payload;
  readonly occurredAt: string;
}

export type ActionEmit = <EventName extends string, Payload>(
  event: ActionEvent<EventName, Payload>,
) => Effect.Effect<void>;

export interface ActionSpanRecord {
  readonly attributes?: Record<string, unknown>;
  readonly durationMs?: number;
  readonly endedAt?: string;
  readonly name: string;
  readonly startedAt?: string;
  readonly status?: "failed" | "succeeded";
}

export type ActionCapabilities<CapabilityNames extends string> = Readonly<
  Partial<Record<CapabilityNames, unknown>>
>;

type TransactionField<Transactional extends boolean, Tx> = Transactional extends true
  ? { readonly tx: Tx }
  : { readonly tx?: never };

export type ActionContext<
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
> = {
  readonly actor: Actor;
  readonly auth: AuthContext;
  readonly request: ActionRequestMetadata;
  readonly logger: ActionLogger;
  readonly tracer: ActionTracer;
  readonly clock: ActionClock;
  readonly idempotency: ActionIdempotency;
  readonly emit: ActionEmit;
  readonly capabilities: ActionCapabilities<CapabilityNames>;
} & TransactionField<Transactional, Tx>;

export type AnyActionContext = ActionContext<string, boolean, unknown>;
