export type ActionIntentMode = "enqueue" | "invoke";

export type ActionSurface = "api" | "cli" | "client" | "reactive" | "system" | "test";

export interface ActionIntent<Name extends string = string, Input = unknown> {
  readonly name: Name;
  readonly input: Input;
  readonly mode: ActionIntentMode;
  readonly surface: ActionSurface;
  readonly source: string;
  readonly idempotencyKey: string;
  readonly correlationId?: string;
  readonly causationId?: string;
  readonly requestedAt: string;
}
