import type {
  StructuredLogEntry,
  StructuredLogger,
} from "@repo/observability/contracts/structured-log";

export interface CreateMemoryStructuredLoggerOptions {
  readonly now?: () => Date;
}

const createEntryWriter =
  (
    level: StructuredLogEntry["level"],
    sink: StructuredLogEntry[],
    now: () => Date,
  ): StructuredLogger[StructuredLogEntry["level"]] =>
  (message, details) => {
    sink.push({
      level,
      message,
      timestamp: now().toISOString(),
      ...(details === undefined ? {} : { details }),
    });
  };

export const createMemoryStructuredLogger = (
  options: CreateMemoryStructuredLoggerOptions = {},
): {
  readonly entries: StructuredLogEntry[];
  readonly logger: StructuredLogger;
} => {
  const entries: StructuredLogEntry[] = [];
  const now = options.now ?? (() => new Date());

  return {
    entries,
    logger: {
      debug: createEntryWriter("debug", entries, now),
      error: createEntryWriter("error", entries, now),
      info: createEntryWriter("info", entries, now),
      warn: createEntryWriter("warn", entries, now),
    },
  };
};
