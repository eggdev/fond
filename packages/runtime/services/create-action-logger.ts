import type { ActionLogEntry, ActionLogger } from "@repo/runtime/contracts/action-context";
import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";

export const createActionLogger = (): {
  readonly entries: ActionLogEntry[];
  readonly logger: ActionLogger;
} => createMemoryStructuredLogger();
