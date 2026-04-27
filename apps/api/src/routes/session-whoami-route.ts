import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";

import { sessionWhoami } from "@repo/session/actions/session-whoami";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

export const sessionWhoamiRoute: ApiRoute = {
  method: "GET",
  path: "/session/whoami",
  handle: async (request, options) => {
    const result = await executeApiAction({
      definition: sessionWhoami,
      input: {},
      logger: options.logger,
      request,
      resolveAuth: options.resolveAuth,
      tracer: options.tracer,
    });

    return createTransportResponse({
      status: 200,
      body: result,
    });
  },
};
