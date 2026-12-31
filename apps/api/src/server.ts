import * as Access from '@repo/access/service/access';
import { Actors } from '@repo/identity/service/actors';
import { Auth } from '@repo/identity/service/auth';
import type { ServerChange, ServicesOf } from '@repo/sync/commands/server-change.server';
import { HttpRoutes } from '@repo/sync/runtime/http-routes.server';
import * as RuntimeJobRunner from '@repo/sync/runtime/job-runner.server';
import { syncSchedules } from '@repo/sync/runtime/jobs.server';
import * as Mcp from '@repo/sync/runtime/mcp.server';
import { migrateSync } from '@repo/sync/runtime/migrate.server';
import { SyncServer } from '@repo/sync/runtime/server.server';
import { Database } from '@repo/sync/service/database';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import type { EventLog } from '@repo/sync/service/event-log';
import * as Jobs from '@repo/sync/service/jobs';
import type { Outbox, RunnableJob } from '@repo/sync/service/jobs';
import type { Route, RouteServicesOf } from '@repo/sync/service/routes';
import * as ServiceServerPackage from '@repo/sync/service/server-package.server';
import type { ServerPackage } from '@repo/sync/service/server-package.server';
import * as ServiceSessions from '@repo/sync/service/sessions';
import type { SyncGroups } from '@repo/sync/service/sync-groups';
import type { Wake } from '@repo/sync/service/wake';
import { Config, Effect, Layer, Option } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { RpcSerialization } from 'effect/rpc';

import { healthResponse } from '@/health-response';
import { packages } from '@/packages';

/** The services that the API gives each server change, job and route of a package, beyond its own. */
type ApiServices = Database | EventLog | Outbox | SyncGroups;

/**
 * A package that a test adds to the API's own packages. The engine's tests
 * add one with a record in a space, a route and a job, so they keep their
 * coverage when kickoff replaces the product packages. It may use only the
 * services that the API gives.
 */
export type TestPackage = ServerPackage<
  ReadonlyArray<ServerChange<ApiServices>>,
  ReadonlyArray<RunnableJob<ApiServices>>,
  ReadonlyArray<Route<ApiServices>>
>;

/**
 * `GET /health` answers 200, so the dev command can see that the API runs. Its
 * JSON names the access mode of the `Actors` Layer and, when `APP_REVISION` is
 * set, the deployed commit SHA for the production proof.
 */
const health = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const { access } = yield* Actors;
    const revision = Option.getOrUndefined(
      yield* Config.option(Config.String('APP_REVISION')).pipe(
        Effect.orElseSucceed(() => Option.none()),
      ),
    );
    yield* router.add('GET', '/health', () => {
      const response = healthResponse(access, revision);
      return Effect.succeed(
        HttpServerResponse.jsonUnsafe(response.body, { status: response.status }),
      );
    });
  }),
);

function isRecordObject(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

function readBearerToken(headers: Headers): string | undefined {
  const raw = headers.get('authorization')?.trim();
  if (!raw || !/^Bearer\s+/iu.test(raw)) {
    return undefined;
  }
  const token = raw.replace(/^Bearer\s+/iu, '').trim();
  return token.length > 0 ? token : undefined;
}

function makeBetterAuthCookie(token: string, secure: boolean): string {
  const name = secure ? '__Secure-better-auth.session_token' : 'better-auth.session_token';
  const secureFlag = secure ? '; Secure' : '';
  return `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=2592000`;
}

async function decorateAuthResponse(
  pathname: string,
  response: Response,
  authRequired: boolean,
): Promise<Response> {
  if (!response.ok) {
    return response;
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return response;
  }
  let body: unknown;
  try {
    body = await response.clone().json();
  } catch {
    return response;
  }
  const headers = new Headers(response.headers);
  if (pathname === '/api/auth/get-session') {
    const nextBody = isRecordObject(body)
      ? { ...body, authRequired }
      : { session: null, user: null, authRequired };
    headers.delete('content-length');
    return Response.json(nextBody, { status: response.status, headers });
  }
  if (pathname === '/api/auth/sign-in/email' || pathname === '/api/auth/sign-up/email') {
    const bearerToken = response.headers.get('set-auth-token');
    if (isRecordObject(body) && bearerToken && bearerToken.length > 0) {
      headers.delete('content-length');
      return Response.json(
        { ...body, sessionToken: bearerToken },
        { status: response.status, headers },
      );
    }
  }
  return response;
}

/**
 * Mounts BetterAuth under `/api/auth/*` when `Auth` is provided and the server
 * runs in sign-in mode. A successful sign-out ends every active sync socket of
 * the signed-out user so live connections close with code 4401.
 */
const authRoutes = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const maybeAuth = yield* Effect.serviceOption(Auth);
    const { access, requiresAuth } = yield* Actors;
    if (access === 'public' || Option.isNone(maybeAuth)) {
      return;
    }
    const auth = maybeAuth.value;
    const sessions = yield* ServiceSessions.Sessions;
    const authRequired = requiresAuth === true;
    yield* router.add('*', '/api/auth/*', (request) =>
      Effect.gen(function* () {
        const pathname = request.url.split('?')[0] ?? '';
        const webRequest = yield* HttpServerRequest.toWeb(request);
        if (request.method === 'POST' && pathname === '/api/auth/activate-session') {
          const token = readBearerToken(webRequest.headers);
          if (!token) {
            return HttpServerResponse.jsonUnsafe(
              { message: 'Missing session token.' },
              { status: 401 },
            );
          }
          const checkReq = new Request(new URL('/api/auth/get-session', webRequest.url).href, {
            method: 'GET',
            headers: { authorization: `Bearer ${token}` },
          });
          const checkRes = yield* auth.handleRequest(checkReq).pipe(Effect.orDie);
          const payload = yield* Effect.tryPromise(() => checkRes.json()).pipe(
            Effect.orElseSucceed(() => null),
          );
          if (!checkRes.ok || !isRecordObject(payload) || !isRecordObject(payload['user'])) {
            return HttpServerResponse.jsonUnsafe(
              { message: 'Session expired. Sign in again.' },
              { status: 401 },
            );
          }
          const isHttps = new URL(webRequest.url).protocol === 'https:';
          return HttpServerResponse.fromWeb(
            Response.json(
              { user: payload['user'], sessionToken: token },
              {
                status: 200,
                headers: {
                  'cache-control': 'no-store',
                  'set-cookie': makeBetterAuthCookie(token, isHttps),
                },
              },
            ),
          );
        }
        const isSignOut = request.method === 'POST' && pathname === '/api/auth/sign-out';
        const signingOutActor = isSignOut
          ? yield* auth
              .sessionFromHeaders(request.headers)
              .pipe(Effect.orElseSucceed(() => Option.none()))
          : Option.none();
        const rawResponse = yield* auth.handleRequest(webRequest).pipe(Effect.orDie);
        const webResponse = yield* Effect.tryPromise(() =>
          decorateAuthResponse(pathname, rawResponse, authRequired),
        ).pipe(Effect.orElseSucceed(() => rawResponse));
        if (isSignOut && webResponse.ok && Option.isSome(signingOutActor)) {
          yield* sessions.end(signingOutActor.value.userId).pipe(Effect.ignore);
        }
        return HttpServerResponse.fromWeb(webResponse);
      }).pipe(Effect.orDie),
    );
  }),
);

/**
 * The API without its HTTP server, database driver, actors or the services of
 * its routes. The composition root in `main.ts` provides them; a test
 * provides test versions. Access names the sync groups that each actor may
 * load. The job runner runs the jobs that the outbox holds. The driver also
 * gives the wake, which tells the other processes of the server about each
 * commit and each sign-out. A test may add packages of its own in `more`.
 */
export function api<E, R>(
  database: Layer.Layer<Database | Wake, E, R>,
  more: ReadonlyArray<TestPackage> = [],
) {
  const {
    contracts,
    serverChanges,
    jobs,
    routes: packageRoutes,
    migrations,
  } = ServiceServerPackage.serverOf([...packages, ...more]);
  /** The HTTP routes of the packages, and the MCP endpoint that serves each command with a `tool` declaration. */
  const routes = [
    ...packageRoutes,
    Mcp.mcpRoute<ServicesOf<typeof serverChanges>>(serverChanges, contracts),
  ];
  /** Runs the migrations of the sync engine, then of each package, before the server takes a request. */
  const migrated = Layer.effectDiscard(
    Effect.gen(function* () {
      const db = yield* Database;
      for (const migrate of [migrateSync, ...migrations]) {
        yield* migrate(db);
      }
    }),
  );
  return HttpRouter.serve(
    Layer.mergeAll(
      // The services of every server change, so a change of any package fits
      // without a common supertype among them.
      SyncServer<ServicesOf<typeof serverChanges>>(serverChanges, contracts),
      HttpRoutes<RouteServicesOf<typeof routes>>(routes, contracts),
      authRoutes,
      health,
    ),
  ).pipe(
    Layer.provide(RpcSerialization.layerJson),
    Layer.provideMerge(RuntimeJobRunner.JobRunner(jobs, syncSchedules, contracts)),
    Layer.provide(ServiceEventLog.eventLog(contracts)),
    Layer.provide(Jobs.OutboxLive),
    Layer.provide(Access.SyncGroupsFromAccess),
    // The app keeps `Sessions`, so a sign-out can end a user's sockets.
    Layer.provideMerge(ServiceSessions.SessionsLive),
    // One wake for the event log and the sessions.
    Layer.provide(Layer.provideMerge(migrated, database)),
  );
}
