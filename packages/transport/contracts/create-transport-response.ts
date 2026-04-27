import type {
  TransportResponse,
  TransportResponseCookie,
} from "@repo/transport/contracts/transport-response";
import type { TransportHeaders } from "@repo/transport/contracts/transport-request";

export interface CreateTransportResponseInput<Body = unknown> {
  readonly status: TransportResponse<Body>["status"];
  readonly headers?: TransportHeaders;
  readonly cookies?: readonly TransportResponseCookie[];
  readonly body?: Body;
}

export const createTransportResponse = <Body = unknown>(
  input: CreateTransportResponseInput<Body>,
): TransportResponse<Body> => ({
  status: input.status,
  headers: input.headers ?? {},
  cookies: input.cookies ?? [],
  ...(input.body === undefined ? {} : { body: input.body }),
});
