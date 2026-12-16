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
import * as Tailnet from '@repo/sync/types/tailnet';
import { Clock, Config, Effect, Exit, Layer, Option } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { RpcSerialization } from 'effect/rpc';

import { healthResponse } from '@/health-response';
import { packages } from '@/packages';

const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;
const HOUSEHOLD_JOIN_LIMIT = 10;
const HOUSEHOLD_JOIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_RATE_LIMIT_KEYS = 10_000;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseSyncOrigins(raw: Option.Option<string>): Option.Option<ReadonlyArray<string>> {
  return Option.flatMap(raw, (list) => {
    const parsed = list
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return parsed.length > 0 ? Option.some(parsed) : Option.none();
  });
}

function isOriginAllowed(
  origin: string,
  allowed: Option.Option<ReadonlyArray<string>>,
  tailnet: string | undefined,
): boolean {
  if (Tailnet.isTailnetOrigin(origin, tailnet)) {
    return true;
  }
  if (Option.isSome(allowed)) {
    return allowed.value.includes(origin);
  }
  if (!URL.canParse(origin)) {
    return false;
  }
  const { hostname } = new URL(origin);
  return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

/** The services that the API gives each server change, job and route of a package, beyond its own. */
type ApiServices = Database | EventLog | Outbox | SyncGroups | Actors;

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

function parseInviteCodeBody(raw: string): string {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'inviteCode' in parsed) {
      const code = parsed.inviteCode;
      return typeof code === 'string' ? code : '';
    }
    return '';
  } catch {
    return '';
  }
}

function isApiPath(rawUrl: string): boolean {
  const pathname = rawUrl.split('?')[0] ?? rawUrl;
  return pathname === '/api' || pathname.startsWith('/api/');
}

function applySecurityHeaders(
  response: HttpServerResponse.HttpServerResponse,
  rawUrl: string,
  production: boolean,
): HttpServerResponse.HttpServerResponse {
  const headers: globalThis.Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
  };
  if (isApiPath(rawUrl)) {
    headers['cache-control'] = 'no-store';
  }
  if (production) {
    headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains';
  }
  return HttpServerResponse.setHeaders(response, headers);
}

/** Applies response security headers and rejects requests with Content-Length > 8 MB. */
const securityHeaders = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const environment = yield* Config.String('APP_ENV').pipe(
      Config.withDefault('production'),
      Effect.orElseSucceed(() => 'production'),
    );
    const production = environment !== 'development';
    yield* router.addGlobalMiddleware((httpEffect) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const contentLength = request.headers['content-length'];
        const parsedLength = contentLength === undefined ? 0 : Number(contentLength);
        const response =
          Number.isFinite(parsedLength) && parsedLength > MAX_REQUEST_BODY_BYTES
            ? HttpServerResponse.jsonUnsafe({ error: 'Request body too large.' }, { status: 413 })
            : yield* httpEffect;
        return applySecurityHeaders(response, request.url, production);
      }),
    );
  }),
);

function createSlidingWindowLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (key: string, nowMs: number): boolean => {
    const cutoff = nowMs - windowMs;
    if (buckets.size >= MAX_RATE_LIMIT_KEYS) {
      for (const [entryKey, times] of buckets) {
        const active = times.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          buckets.delete(entryKey);
        } else {
          buckets.set(entryKey, active);
        }
      }
    }
    const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= limit) {
      buckets.set(key, recent);
      return false;
    }
    recent.push(nowMs);
    buckets.set(key, recent);
    return true;
  };
}

function clientIpFromHeaders(
  headers: Readonly<globalThis.Record<string, string | undefined>>,
): string | null {
  const forwarded = headers['x-forwarded-for']?.split(',')[0]?.trim();
  if (forwarded && forwarded.length > 0) {
    return forwarded;
  }
  const realIp = headers['x-real-ip']?.trim();
  return realIp && realIp.length > 0 ? realIp : null;
}

function handleAuthFailure(routeLabel: string) {
  return <A, R>(effect: Effect.Effect<A, unknown, R>) =>
    effect.pipe(
      Effect.catchCause((cause) =>
        Effect.logError(`Auth route ${routeLabel} failed`, cause).pipe(
          Effect.as(
            HttpServerResponse.jsonUnsafe(
              { error: 'Authentication service error.' },
              { status: 500 },
            ),
          ),
        ),
      ),
    );
}

/**
 * Mounts BetterAuth under `/api/auth/*` and household invite endpoints when
 * `Auth` is provided and the server runs in sign-in mode. A successful sign-out
 * or household join ends every active sync socket of that user so live
 * connections close with code 4401 and reconnect under the updated session.
 */
const authRoutes = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const maybeAuth = yield* Effect.serviceOption(Auth);
    const actors = yield* Actors;
    if (actors.access === 'public' || Option.isNone(maybeAuth)) {
      return;
    }
    const auth = maybeAuth.value;
    const sessions = yield* ServiceSessions.Sessions;
    const allowedOrigins = parseSyncOrigins(yield* Config.option(Config.String('SYNC_ORIGINS')));
    const environment = yield* Config.String('APP_ENV').pipe(Config.withDefault('production'));
    const dnsName = yield* Config.String('DEV_TAILNET_HOST').pipe(Config.withDefault(''));
    const tailnet = environment === 'development' ? Tailnet.tailnetHost(dnsName) : undefined;
    const allowJoinAttempt = createSlidingWindowLimiter(
      HOUSEHOLD_JOIN_LIMIT,
      HOUSEHOLD_JOIN_WINDOW_MS,
    );
    yield* router.add('GET', '/api/auth/providers', () =>
      Effect.succeed(
        HttpServerResponse.jsonUnsafe({
          appleNative: true,
          appleWeb: auth.appleWebEnabled,
        }),
      ),
    );
    yield* router.add('GET', '/api/auth/household', (request) =>
      Effect.gen(function* () {
        const resolved = yield* Effect.exit(actors.fromHeaders(request.headers));
        if (Exit.isFailure(resolved)) {
          return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
        }
        const info = yield* auth.householdInfo(resolved.value);
        return HttpServerResponse.jsonUnsafe(info);
      }).pipe(handleAuthFailure('GET /api/auth/household')),
    );
    yield* router.add('POST', '/api/auth/household/join', (request) =>
      Effect.gen(function* () {
        const { origin } = request.headers;
        if (origin !== undefined && !isOriginAllowed(origin, allowedOrigins, tailnet)) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, message: 'Origin not allowed.' },
            { status: 403 },
          );
        }
        const contentType = (request.headers['content-type'] ?? '').toLowerCase();
        if (!contentType.startsWith('application/json')) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, message: 'Content-Type must be application/json.' },
            { status: 415 },
          );
        }
        const resolved = yield* Effect.exit(actors.fromHeaders(request.headers));
        if (Exit.isFailure(resolved)) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, message: 'Sign in required.' },
            { status: 401 },
          );
        }
        const nowMs = yield* Clock.currentTimeMillis;
        const userAllowed = allowJoinAttempt(`user:${resolved.value.userId}`, nowMs);
        const ip = clientIpFromHeaders(request.headers);
        const ipAllowed = ip === null ? true : allowJoinAttempt(`ip:${ip}`, nowMs);
        if (!userAllowed || !ipAllowed) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, message: 'Too many household join attempts. Please try again later.' },
            { status: 429 },
          );
        }
        const rawBody = yield* request.text.pipe(Effect.orElseSucceed(() => ''));
        if (Buffer.byteLength(rawBody, 'utf-8') > MAX_REQUEST_BODY_BYTES) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, message: 'Request body too large.' },
            { status: 413 },
          );
        }
        const inviteCode = parseInviteCodeBody(rawBody);
        const result = yield* auth.joinHousehold(resolved.value.userId, inviteCode);
        if (result.ok) {
          yield* sessions.end(resolved.value.userId).pipe(Effect.ignore);
        }
        return HttpServerResponse.jsonUnsafe(result, { status: result.ok ? 200 : 400 });
      }).pipe(handleAuthFailure('POST /api/auth/household/join')),
    );
    yield* router.add('*', '/api/auth/*', (request) =>
      Effect.gen(function* () {
        const isSignOut =
          request.method === 'POST' && request.url.split('?')[0] === '/api/auth/sign-out';
        const signingOutActor = isSignOut
          ? yield* auth
              .sessionFromHeaders(request.headers)
              .pipe(Effect.orElseSucceed(() => Option.none()))
          : Option.none();
        const webRequest = yield* HttpServerRequest.toWeb(request);
        const webResponse = yield* auth.handleRequest(webRequest);
        if (isSignOut && webResponse.ok && Option.isSome(signingOutActor)) {
          yield* sessions.end(signingOutActor.value.userId).pipe(Effect.ignore);
        }
        return HttpServerResponse.fromWeb(webResponse);
      }).pipe(handleAuthFailure('* /api/auth/*')),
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
      securityHeaders,
      // The services of every server change, so a change of any package fits
      // without a common supertype among them.
      SyncServer<ServicesOf<typeof serverChanges>>(serverChanges, contracts),
      HttpRoutes<RouteServicesOf<typeof routes> | Actors>(routes, contracts),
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
