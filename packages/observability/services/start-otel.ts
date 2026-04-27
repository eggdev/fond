import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { ConsoleMetricExporter, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import type { PushMetricExporter } from "@opentelemetry/sdk-metrics";
import { ConsoleSpanExporter } from "@opentelemetry/sdk-trace-base";
import type { SpanExporter } from "@opentelemetry/sdk-trace-base";

import type { OtelConfig, StartedOtel } from "@repo/observability/contracts/otel-config";
import type { StructuredLogger } from "@repo/observability/contracts/structured-log";

export interface StartOtelOptions {
  readonly logger?: StructuredLogger;
}

const createTraceExporter = (config: OtelConfig): SpanExporter => {
  if (config.traceExporter === "console") {
    return new ConsoleSpanExporter();
  }

  return new OTLPTraceExporter({
    ...(Object.keys(config.otlpHeaders).length === 0 ? {} : { headers: config.otlpHeaders }),
    ...(config.otlpTracesEndpoint === undefined ? {} : { url: config.otlpTracesEndpoint }),
  });
};

const createMetricExporter = (config: OtelConfig): PushMetricExporter => {
  if (config.metricExporter === "console") {
    return new ConsoleMetricExporter();
  }

  return new OTLPMetricExporter({
    ...(Object.keys(config.otlpMetricsHeaders).length === 0
      ? {}
      : { headers: config.otlpMetricsHeaders }),
    ...(config.otlpMetricsEndpoint === undefined ? {} : { url: config.otlpMetricsEndpoint }),
  });
};

export const startOtel = (config: OtelConfig, options: StartOtelOptions = {}): StartedOtel => {
  if (config.traceExporter === "none" && config.metricExporter === "none") {
    options.logger?.debug("observability.otel.disabled", {
      serviceName: config.serviceName,
    });

    return {
      enabled: false,
      shutdown: async () => {},
    };
  }

  const metricReader =
    config.metricExporter === "none"
      ? undefined
      : new PeriodicExportingMetricReader({
          exporter: createMetricExporter(config),
          ...(config.metricExportIntervalMs === undefined
            ? {}
            : { exportIntervalMillis: config.metricExportIntervalMs }),
          ...(config.metricExportTimeoutMs === undefined
            ? {}
            : { exportTimeoutMillis: config.metricExportTimeoutMs }),
        });

  const sdk = new NodeSDK({
    instrumentations: config.autoInstrumentationsEnabled ? [getNodeAutoInstrumentations()] : [],
    ...(metricReader === undefined ? {} : { metricReaders: [metricReader] }),
    resource: resourceFromAttributes({
      ...config.resourceAttributes,
      "service.name": config.serviceName,
      ...(config.deploymentEnvironment === undefined
        ? {}
        : { "deployment.environment.name": config.deploymentEnvironment }),
      ...(config.serviceVersion === undefined ? {} : { "service.version": config.serviceVersion }),
    }),
    ...(config.traceExporter === "none" ? {} : { traceExporter: createTraceExporter(config) }),
  });

  sdk.start();

  options.logger?.info("observability.otel.started", {
    autoInstrumentationsEnabled: config.autoInstrumentationsEnabled,
    metricExporter: config.metricExporter,
    serviceName: config.serviceName,
    traceExporter: config.traceExporter,
  });

  return {
    enabled: true,
    shutdown: async () => {
      await sdk.shutdown();
      options.logger?.info("observability.otel.stopped", {
        metricExporter: config.metricExporter,
        serviceName: config.serviceName,
        traceExporter: config.traceExporter,
      });
    },
  };
};
