import type { TransportResponse } from "@repo/transport/contracts/transport-response";

export const toHttpResponse = (response: TransportResponse) =>
  new Response(response.body === undefined ? null : JSON.stringify(response.body), {
    status: response.status,
    headers: {
      "content-type": "application/json",
      ...response.headers,
    },
  });
