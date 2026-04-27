import { Hono } from "hono";

import type { ApiAdapterOptions } from "@/contracts/api-adapter-options";
import type { ApiRoute } from "@/contracts/api-route";
import { handleApiRouteRequest } from "@/runtime/handle-api-route-request";
import { apiRoutes } from "@/routes/routes";

export interface HonoApiAppOptions extends ApiAdapterOptions {
  readonly routes?: readonly ApiRoute[];
}

export const createHonoApiApp = ({
  routes = apiRoutes,
  ...adapterOptions
}: HonoApiAppOptions = {}) => {
  const app = new Hono();

  for (const route of routes) {
    app.on(route.method, route.path, (context) =>
      handleApiRouteRequest({
        options: adapterOptions,
        pathParams: context.req.param(),
        request: context.req.raw,
        route,
      }),
    );
  }

  app.notFound((context) =>
    handleApiRouteRequest({
      options: adapterOptions,
      request: context.req.raw,
    }),
  );

  return app;
};
