import type { StructuredLogger } from "@repo/observability/contracts/structured-log";

const write =
  (level: "debug" | "error" | "info" | "warn"): StructuredLogger[typeof level] =>
  (message, details) => {
    const entry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(details === undefined ? {} : { details }),
    };

    console[level](JSON.stringify(entry));
  };

export const createConsoleStructuredLogger = (): StructuredLogger => ({
  debug: write("debug"),
  error: write("error"),
  info: write("info"),
  warn: write("warn"),
});
