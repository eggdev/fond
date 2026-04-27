import type { TransportHeaders } from "@repo/transport/contracts/transport-request";

export type TransportStatusCode = number;

export type TransportResponseCookieSameSite = "lax" | "none" | "strict";

export interface TransportResponseCookie {
  readonly name: string;
  readonly value: string;
  readonly domain?: string;
  readonly httpOnly?: boolean;
  readonly maxAgeSeconds?: number;
  readonly path?: string;
  readonly sameSite?: TransportResponseCookieSameSite;
  readonly secure?: boolean;
}

export interface TransportResponse<Body = unknown> {
  readonly status: TransportStatusCode;
  readonly headers: TransportHeaders;
  readonly cookies: readonly TransportResponseCookie[];
  readonly body?: Body;
}
