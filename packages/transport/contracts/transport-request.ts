import type { ActionSurface } from "@repo/action-intent/contracts/action-intent";

export type TransportMethod =
  | "CONNECT"
  | "DELETE"
  | "GET"
  | "HEAD"
  | "OPTIONS"
  | "PATCH"
  | "POST"
  | "PUT"
  | "TRACE";

export type TransportHeaderValue = string;

export type TransportHeaders = Readonly<Record<string, TransportHeaderValue>>;

export type TransportCookies = Readonly<Record<string, string>>;

export type TransportQueryValue = string | readonly string[];

export type TransportQuery = Readonly<Record<string, TransportQueryValue>>;

export interface TransportRequestContext {
  readonly source: string;
  readonly surface: ActionSurface;
  readonly requestId?: string;
  readonly correlationId?: string;
  readonly causationId?: string;
  readonly receivedAt?: string;
}

export interface TransportRequest<Body = unknown> {
  readonly method: TransportMethod;
  readonly path: string;
  readonly headers: TransportHeaders;
  readonly cookies: TransportCookies;
  readonly query: TransportQuery;
  readonly body?: Body;
  readonly ipAddress?: string;
  readonly userAgent?: string;
  readonly context: TransportRequestContext;
}
