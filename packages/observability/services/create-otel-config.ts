import type { OtelConfig, OtelTraceExporter } from "@repo/observability/contracts/otel-config";
import type {
  OtelMetricExporter,
  OtelSignalExporter,
} from "@repo/observability/contracts/otel-config";

export interface CreateOtelConfigFromEnvOptions {
  readonly defaultServiceName?: string;
}

type EnvLike = Readonly<Record<string, string | undefined>>;

const parseSignalExporter = (
  value: string | undefined,
  variableName: string,
): OtelSignalExporter => {
  const normalized = value?.trim().toLowerCase();

  if (!normalized || normalized === "none") {
    return "none";
  }

  if (normalized === "console") {
    return "console";
  }

  if (normalized === "otlp" || normalized === "otlp-http") {
    return "otlp-http";
  }

  throw new Error(
    `Unsupported ${variableName} "${value}". Expected none, console, otlp, or otlp-http.`,
  );
};

const parseTraceExporter = (value: string | undefined): OtelTraceExporter =>
  parseSignalExporter(value, "OTEL_TRACES_EXPORTER");

const parseMetricExporter = (value: string | undefined): OtelMetricExporter =>
  parseSignalExporter(value, "OTEL_METRICS_EXPORTER");

const parseBoolean = (value: string | undefined, fallback: boolean): boolean => {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) {
    return fallback;
  }

  if (["1", "true", "yes", "on"].includes(normalized)) {
    return true;
  }

  if (["0", "false", "no", "off"].includes(normalized)) {
    return false;
  }

  throw new Error(`Invalid boolean value "${value}". Expected true or false.`);
};

const parsePositiveInteger = (
  value: string | undefined,
  variableName: string,
): number | undefined => {
  if (!value?.trim()) {
    return undefined;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${variableName} "${value}". Expected a positive integer.`);
  }

  return parsed;
};

const parseKeyValueList = (
  value: string | undefined,
  variableName: string,
): Readonly<Record<string, string>> => {
  if (!value?.trim()) {
    return {};
  }

  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      const separatorIndex = entry.indexOf("=");

      if (separatorIndex <= 0) {
        throw new Error(`Invalid ${variableName} entry "${entry}". Expected key=value.`);
      }

      return [
        entry.slice(0, separatorIndex).trim(),
        entry.slice(separatorIndex + 1).trim(),
      ] as const;
    });

  return Object.fromEntries(entries);
};

export const createOtelConfigFromEnv = (
  env: EnvLike,
  options: CreateOtelConfigFromEnvOptions = {},
): OtelConfig => {
  const serviceName = env.OTEL_SERVICE_NAME?.trim() || options.defaultServiceName || "harness";
  const sdkDisabled = parseBoolean(env.OTEL_SDK_DISABLED, false);
  const traceExporter = sdkDisabled ? "none" : parseTraceExporter(env.OTEL_TRACES_EXPORTER);
  const metricExporter = sdkDisabled ? "none" : parseMetricExporter(env.OTEL_METRICS_EXPORTER);

  return {
    autoInstrumentationsEnabled:
      !sdkDisabled && parseBoolean(env.HARNESS_OTEL_AUTO_INSTRUMENTATIONS, true),
    deploymentEnvironment:
      env.OTEL_DEPLOYMENT_ENVIRONMENT?.trim() || env.NODE_ENV?.trim() || "development",
    metricExportIntervalMs: parsePositiveInteger(
      env.OTEL_METRIC_EXPORT_INTERVAL,
      "OTEL_METRIC_EXPORT_INTERVAL",
    ),
    metricExportTimeoutMs: parsePositiveInteger(
      env.OTEL_METRIC_EXPORT_TIMEOUT,
      "OTEL_METRIC_EXPORT_TIMEOUT",
    ),
    metricExporter,
    otlpHeaders: parseKeyValueList(
      env.OTEL_EXPORTER_OTLP_TRACES_HEADERS ?? env.OTEL_EXPORTER_OTLP_HEADERS,
      "OTEL_EXPORTER_OTLP_HEADERS",
    ),
    otlpMetricsEndpoint: env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT?.trim() || undefined,
    otlpMetricsHeaders: parseKeyValueList(
      env.OTEL_EXPORTER_OTLP_METRICS_HEADERS ?? env.OTEL_EXPORTER_OTLP_HEADERS,
      "OTEL_EXPORTER_OTLP_METRICS_HEADERS",
    ),
    otlpTracesEndpoint: env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim() || undefined,
    resourceAttributes: parseKeyValueList(env.OTEL_RESOURCE_ATTRIBUTES, "OTEL_RESOURCE_ATTRIBUTES"),
    serviceName,
    serviceVersion: env.OTEL_SERVICE_VERSION?.trim() || undefined,
    traceExporter,
  };
};
