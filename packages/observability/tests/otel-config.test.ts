import { describe, expect, test } from "bun:test";

import { createOtelConfigFromEnv } from "@repo/observability/services/create-otel-config";

describe("otel config", () => {
  test("defaults to disabled traces with stable service metadata", () => {
    expect(createOtelConfigFromEnv({}, { defaultServiceName: "fond-api" })).toEqual({
      autoInstrumentationsEnabled: true,
      deploymentEnvironment: "development",
      metricExportIntervalMs: undefined,
      metricExportTimeoutMs: undefined,
      metricExporter: "none",
      otlpHeaders: {},
      otlpMetricsEndpoint: undefined,
      otlpMetricsHeaders: {},
      otlpTracesEndpoint: undefined,
      resourceAttributes: {},
      serviceName: "fond-api",
      serviceVersion: undefined,
      traceExporter: "none",
    });
  });

  test("parses otlp-http exporter settings from standard OTEL env vars", () => {
    expect(
      createOtelConfigFromEnv({
        NODE_ENV: "production",
        OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: "https://collector.example.test/v1/metrics",
        OTEL_EXPORTER_OTLP_METRICS_HEADERS: "x-metric=metric-token",
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "https://collector.example.test/v1/traces",
        OTEL_EXPORTER_OTLP_HEADERS: "authorization=Bearer token,x-tenant=fond",
        OTEL_METRIC_EXPORT_INTERVAL: "30000",
        OTEL_METRICS_EXPORTER: "console",
        OTEL_RESOURCE_ATTRIBUTES: "service.namespace=fond,host.name=local",
        OTEL_SERVICE_NAME: "api",
        OTEL_SERVICE_VERSION: "2026.04.24",
        OTEL_TRACES_EXPORTER: "otlp",
      }),
    ).toEqual({
      autoInstrumentationsEnabled: true,
      deploymentEnvironment: "production",
      metricExportIntervalMs: 30000,
      metricExportTimeoutMs: undefined,
      metricExporter: "console",
      otlpHeaders: {
        authorization: "Bearer token",
        "x-tenant": "fond",
      },
      otlpMetricsEndpoint: "https://collector.example.test/v1/metrics",
      otlpMetricsHeaders: {
        "x-metric": "metric-token",
      },
      otlpTracesEndpoint: "https://collector.example.test/v1/traces",
      resourceAttributes: {
        "host.name": "local",
        "service.namespace": "fond",
      },
      serviceName: "api",
      serviceVersion: "2026.04.24",
      traceExporter: "otlp-http",
    });
  });

  test("fails fast on unsupported exporter values", () => {
    expect(() =>
      createOtelConfigFromEnv({
        OTEL_TRACES_EXPORTER: "vendor-special",
      }),
    ).toThrow("Unsupported OTEL_TRACES_EXPORTER");
  });

  test("supports disabling the SDK and auto-instrumentations", () => {
    expect(
      createOtelConfigFromEnv({
        FOND_OTEL_AUTO_INSTRUMENTATIONS: "false",
        OTEL_METRICS_EXPORTER: "console",
        OTEL_SDK_DISABLED: "true",
        OTEL_TRACES_EXPORTER: "console",
      }),
    ).toMatchObject({
      autoInstrumentationsEnabled: false,
      metricExporter: "none",
      traceExporter: "none",
    });
  });
});
