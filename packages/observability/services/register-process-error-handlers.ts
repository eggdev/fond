import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import { formatOtelAttributeValue } from "@repo/observability/services/otel-attributes";

export interface RegisterProcessErrorHandlersOptions {
  readonly logger: StructuredLogger;
  readonly onFatal?: (error: Error) => void | Promise<void>;
}

export interface RegisteredProcessErrorHandlers {
  readonly unregister: () => void;
}

const normalizeError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(formatOtelAttributeValue(error));

const errorDetails = (error: Error): Readonly<Record<string, unknown>> => ({
  message: error.message,
  name: error.name,
  stack: error.stack,
});

export const registerProcessErrorHandlers = ({
  logger,
  onFatal,
}: RegisterProcessErrorHandlersOptions): RegisteredProcessErrorHandlers => {
  const unhandledRejectionHandler = (reason: unknown) => {
    const error = normalizeError(reason);

    logger.error("process.unhandled_rejection", errorDetails(error));
  };

  const uncaughtExceptionHandler = (error: Error) => {
    logger.error("process.uncaught_exception", errorDetails(error));
    void onFatal?.(error);
  };

  process.on("unhandledRejection", unhandledRejectionHandler);
  process.on("uncaughtException", uncaughtExceptionHandler);

  return {
    unregister: () => {
      process.off("unhandledRejection", unhandledRejectionHandler);
      process.off("uncaughtException", uncaughtExceptionHandler);
    },
  };
};
