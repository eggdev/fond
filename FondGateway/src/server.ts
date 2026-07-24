import { HttpServer } from "@effect/platform";
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { createServer } from "node:http";

import { NodeAppAttestVerifierLive } from "./appAttest.js";
import { BarcodeResolverLive } from "./barcodeResolver.js";
import { loadGatewayConfig } from "./config.js";
import { makeGatewayRouter } from "./router.js";
import {
  InstallationSecurityCore,
  InstallationSecurityCoreLayer,
} from "./securityCore.js";
import { SQLiteSecurityDatabase } from "./sqliteSecurityDatabase.js";
import { VllmClientLive } from "./vllmClient.js";

const main = Effect.gen(function* () {
  const configuration = yield* loadGatewayConfig;
  const appAttest = NodeAppAttestVerifierLive(configuration.appAttest);
  const database = SQLiteSecurityDatabase.layer(configuration.databasePath);
  const security = InstallationSecurityCoreLayer().pipe(
    Layer.provide(Layer.merge(appAttest, database)),
  );
  const model = VllmClientLive(configuration.vllm);
  const barcodeResolver = BarcodeResolverLive(configuration.barcodeResolver);
  const maintenance = Layer.scopedDiscard(
    Effect.gen(function* () {
      const installationSecurity = yield* InstallationSecurityCore;
      yield* installationSecurity.performMaintenance;
      const scheduledMaintenance = installationSecurity.performMaintenance.pipe(
        Effect.catchAll(() => Effect.void),
      );
      yield* Effect.forkScoped(
        Effect.sleep("24 hours").pipe(
          Effect.zipRight(scheduledMaintenance),
          Effect.forever,
        ),
      );
    }),
  ).pipe(Layer.provide(security));

  const server = HttpServer.serve(makeGatewayRouter()).pipe(
    Layer.provide(Layer.merge(Layer.merge(security, model), barcodeResolver)),
    Layer.provide(
      NodeHttpServer.layer(createServer, {
        host: configuration.host,
        port: configuration.port,
      }),
    ),
  );
  const application = Layer.merge(server, maintenance);

  yield* Layer.launch(application);
});

NodeRuntime.runMain(main);
