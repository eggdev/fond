# OpenTelemetry Baseline

Harness uses OpenTelemetry as the provider-neutral telemetry seam. The repo does not assume a collector or vendor. Export is disabled by default, while structured application logs continue to run locally and in tests.

## Ownership

- `@repo/observability` owns OpenTelemetry config parsing, SDK startup, auto-instrumentation registration, attribute normalization, and tracer factories.
- `@repo/runtime` owns only structural tracer contracts and must not import OpenTelemetry directly.
- Apps initialize OpenTelemetry once at process startup before application modules are loaded, then pass concrete tracers into adapter seams.

## Trace Export

Set `OTEL_TRACES_EXPORTER` to choose the exporter:

- `none`: do not register an OTEL SDK. This is the default.
- `console`: print spans locally for diagnostics.
- `otlp` or `otlp-http`: export traces through OTLP/HTTP.

For OTLP/HTTP, prefer `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` when the traces endpoint is known. `OTEL_EXPORTER_OTLP_HEADERS` or `OTEL_EXPORTER_OTLP_TRACES_HEADERS` can provide comma-separated `key=value` headers.

## Metrics Export

Set `OTEL_METRICS_EXPORTER` to choose the metrics exporter:

- `none`: do not export metrics. This is the default.
- `console`: print metrics locally for diagnostics.
- `otlp` or `otlp-http`: export metrics through OTLP/HTTP.

For OTLP/HTTP metrics, prefer `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT`. `OTEL_EXPORTER_OTLP_METRICS_HEADERS` can provide comma-separated `key=value` headers. `OTEL_METRIC_EXPORT_INTERVAL` and `OTEL_METRIC_EXPORT_TIMEOUT` configure periodic metric export timing in milliseconds.

## Auto-Instrumentation

When either traces or metrics are enabled, Harness registers `@opentelemetry/auto-instrumentations-node` by default. This captures supported Node library behavior such as HTTP, fetch/undici, database drivers, Redis, queues, and common frameworks when those libraries are present and compatible with the runtime.

Use standard OpenTelemetry instrumentation filters to narrow coverage:

- `OTEL_NODE_ENABLED_INSTRUMENTATIONS`: enable only named instrumentations.
- `OTEL_NODE_DISABLED_INSTRUMENTATIONS`: disable named instrumentations.

Set `HARNESS_OTEL_AUTO_INSTRUMENTATIONS=false` to disable auto-instrumentation entirely while keeping the SDK/exporters active.

The API app runs through `apps/api/src/start.ts`, which initializes OpenTelemetry before dynamically importing the server. That ordering is required for automatic instrumentation to patch libraries before app code loads.

## Resource Metadata

Supported service metadata:

- `OTEL_SERVICE_NAME`: service name. The API app defaults to `harness-api`.
- `OTEL_SERVICE_VERSION`: deployed version or build identifier.
- `OTEL_DEPLOYMENT_ENVIRONMENT`: deployment environment. Falls back to `NODE_ENV`, then `development`.
- `OTEL_RESOURCE_ATTRIBUTES`: comma-separated resource attributes in `key=value` form.

## Current Instrumentation

- API requests are wrapped in an OTEL span named `api.request`.
- Runtime actions use an injected `ActionTracer`; the API app currently injects the OTEL implementation.
- Request/action structured logs remain active independently of OTEL export.
- Process-level unhandled rejections and uncaught exceptions are logged as structured error events.

## Error Tracking And Alerts

OpenTelemetry collects and exports telemetry; it is not an alerting system by itself. Harness emits structured problem responses, action failure logs, process fatal logs, spans, and optional metrics so that alerts can be added through a collector/backend/provider later without changing domain code.

Without an external service, the baseline can still write actionable structured logs and console telemetry. Production alert routing will need a sink, for example an OTEL collector plus alerting backend, a log pipeline, or a provider plugin.

Future event bus, outbox, scheduler, and payment integrations should reuse the same `@repo/observability` seams instead of creating provider-specific instrumentation.
