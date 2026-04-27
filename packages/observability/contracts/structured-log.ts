export type StructuredLogLevel = "debug" | "error" | "info" | "warn";

export interface StructuredLogEntry {
  readonly details?: Readonly<Record<string, unknown>>;
  readonly level: StructuredLogLevel;
  readonly message: string;
  readonly timestamp: string;
}

export interface StructuredLogger {
  readonly debug: (message: string, details?: Readonly<Record<string, unknown>>) => void;
  readonly error: (message: string, details?: Readonly<Record<string, unknown>>) => void;
  readonly info: (message: string, details?: Readonly<Record<string, unknown>>) => void;
  readonly warn: (message: string, details?: Readonly<Record<string, unknown>>) => void;
}
