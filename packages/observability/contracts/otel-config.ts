export type OtelSignalExporter = "console" | "none" | "otlp-http";

export type OtelMetricExporter = OtelSignalExporter;

export type OtelTraceExporter = OtelSignalExporter;

export interface OtelConfig {
  readonly autoInstrumentationsEnabled: boolean;
  readonly deploymentEnvironment?: string;
  readonly metricExportIntervalMs?: number;
  readonly metricExportTimeoutMs?: number;
  readonly metricExporter: OtelMetricExporter;
  readonly otlpHeaders: Readonly<Record<string, string>>;
  readonly otlpMetricsEndpoint?: string;
  readonly otlpMetricsHeaders: Readonly<Record<string, string>>;
  readonly otlpTracesEndpoint?: string;
  readonly resourceAttributes: Readonly<Record<string, string>>;
  readonly serviceName: string;
  readonly serviceVersion?: string;
  readonly traceExporter: OtelTraceExporter;
}

export interface StartedOtel {
  readonly enabled: boolean;
  readonly shutdown: () => Promise<void>;
}
