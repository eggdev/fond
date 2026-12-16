/**
 * Cloudflare Worker router + `HouseholdSyncDO` Durable Object entrypoint.
 *
 * Responsibilities:
 * 1. Authenticate `/api/*` and `/sync` (including WebSocket upgrade) requests
 *    and forward them to the tenant-isolated household Durable Object
 *    (`env.HOUSEHOLD_SYNC.idFromName(auth.householdId)`), stripping any
 *    client-supplied internal identity headers first.
 * 2. Authenticate `/media/motions/:motionId` requests and serve sanitized
 *    motion JSON objects from private R2 (`env.FOND_DATA`), strictly blocking
 *    raw/private source paths (`sources/mobility-bundle`,
 *    `sources/sugarwod-catalyst`, `..`, encoded traversal, or any `*_source`
 *    key) with 403 Forbidden.
 * 3. Fall back to Workers Static Assets (`env.ASSETS.fetch(request)`) for all
 *    remaining web app routes.
 */

import { Effect } from 'effect';
import * as Reactivity from 'effect/reactivity/Reactivity';
import type * as SqlClient from 'effect/sql/SqlClient';

import type {
  AssetsFetcher,
  DurableObjectNamespaceLike,
  DurableObjectStateLike,
  R2Bucket,
} from './do-sql-storage.ts';
import { makeDoSqliteClient } from './do-sqlite-client.ts';
import type { DoSqliteClientService } from './do-sqlite-client.ts';
import { makeDoWake } from './do-wake.ts';
import type { WakeDoService, WakeDoSignal } from './do-wake.ts';

export const INTERNAL_HOUSEHOLD_HEADER = 'x-fond-household-id';
export const INTERNAL_USER_HEADER = 'x-fond-user-id';

const DEFAULT_MOTION_KEY_PREFIX = 'motions/sanitized/';
const DEFAULT_MOTION_CACHE_SECONDS = 300;
const SAFE_MOTION_ID = /^[a-z0-9][a-z0-9-]{0,127}$/iu;
const SAFE_HOUSEHOLD_ID = /^[a-z0-9][a-z0-9_-]{0,127}$/iu;

export interface HouseholdAuthContext {
  readonly householdId: string;
  readonly userId: string;
  readonly roles?: ReadonlyArray<string> | undefined;
}

export interface HouseholdWorkerEnv {
  readonly HOUSEHOLD_SYNC: DurableObjectNamespaceLike;
  readonly FOND_DATA: R2Bucket;
  readonly ASSETS: AssetsFetcher;
  readonly [key: string]: unknown;
}

export type AuthenticateRequest = (
  request: Request,
  env: HouseholdWorkerEnv,
) => Promise<HouseholdAuthContext | null> | HouseholdAuthContext | null;

export interface HouseholdWorkerDeps {
  readonly authenticate: AuthenticateRequest;
  /** R2 key prefix for sanitized motion JSON documents. Defaults to `'motions/sanitized/'`. */
  readonly motionKeyPrefix?: string | undefined;
  /** Private cache max-age in seconds for sanitized motion JSON responses. Defaults to `300`. */
  readonly maxMotionCacheSeconds?: number | undefined;
}

export interface HouseholdWorkerHandler {
  fetch(request: Request, env: HouseholdWorkerEnv): Promise<Response>;
}

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function normalizePrefix(prefix: string): string {
  const cleaned = prefix.replace(/^\/+/u, '');
  return cleaned.endsWith('/') || cleaned.length === 0 ? cleaned : `${cleaned}/`;
}

function safeDecodeRepeatedly(value: string): string | null {
  let current = value;
  for (let i = 0; i < 3; i++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (decoded === current) {
      return decoded;
    }
    current = decoded;
  }
  return current;
}

/**
 * Returns `true` if a path or R2 object key references private/raw source
 * material, path traversal, or any `*_source` asset that must never be served.
 */
export function isPrivateR2Key(candidate: string): boolean {
  const decoded = safeDecodeRepeatedly(candidate);
  if (decoded === null) {
    return true;
  }

  for (const sample of [candidate, decoded]) {
    const normalized = sample.replaceAll('\\', '/').toLowerCase();
    if (
      normalized.includes('\0') ||
      normalized.includes('..') ||
      normalized.includes('%2e') ||
      normalized.includes('%5c')
    ) {
      return true;
    }
    if (
      normalized.includes('sources/mobility-bundle') ||
      normalized.includes('sources/sugarwod-catalyst') ||
      normalized.startsWith('sources/') ||
      normalized.includes('/sources/')
    ) {
      return true;
    }
    const segments = normalized.split('/').filter((segment) => segment.length > 0);
    for (const segment of segments) {
      const stem = segment.includes('.') ? segment.slice(0, segment.indexOf('.')) : segment;
      if (segment.endsWith('_source') || stem.endsWith('_source')) {
        return true;
      }
    }
  }

  return false;
}

function extractRawRequestPath(rawUrl: string): string {
  const schemeIdx = rawUrl.indexOf('://');
  const pathStart = schemeIdx === -1 ? 0 : rawUrl.indexOf('/', schemeIdx + 3);
  if (pathStart === -1) {
    return '/';
  }
  const queryIdx = rawUrl.indexOf('?', pathStart);
  const hashIdx = rawUrl.indexOf('#', pathStart);
  let end = rawUrl.length;
  if (queryIdx !== -1 && queryIdx < end) {
    end = queryIdx;
  }
  if (hashIdx !== -1 && hashIdx < end) {
    end = hashIdx;
  }
  return rawUrl.slice(pathStart, end);
}

/**
 * Validates a `/media/motions/:motionId` request and resolves its private R2
 * key, returning `null` if the path is disallowed or attempts traversal.
 */
export function resolveSanitizedMotionKey(
  rawUrl: string,
  motionKeyPrefix = DEFAULT_MOTION_KEY_PREFIX,
): string | null {
  const rawPath = extractRawRequestPath(rawUrl);
  if (isPrivateR2Key(rawPath)) {
    return null;
  }

  let pathname: string;
  try {
    pathname = new URL(rawUrl).pathname;
  } catch {
    return null;
  }

  if (isPrivateR2Key(pathname)) {
    return null;
  }

  const motionsPrefix = '/media/motions/';
  if (!pathname.startsWith(motionsPrefix)) {
    return null;
  }

  const rawSegment = rawPath.startsWith(motionsPrefix)
    ? rawPath.slice(motionsPrefix.length)
    : pathname.slice(motionsPrefix.length);

  if (rawSegment.length === 0 || rawSegment.includes('/') || rawSegment.includes('\\')) {
    return null;
  }
  if (rawSegment.toLowerCase().includes('%2f') || rawSegment.toLowerCase().includes('%5c')) {
    return null;
  }

  const decodedId = safeDecodeRepeatedly(rawSegment);
  if (decodedId === null || decodedId !== rawSegment) {
    return null;
  }

  const normalizedId = decodedId.endsWith('.json') ? decodedId.slice(0, -'.json'.length) : decodedId;
  if (!SAFE_MOTION_ID.test(normalizedId)) {
    return null;
  }

  const key = `${normalizePrefix(motionKeyPrefix)}${normalizedId}.json`;
  if (isPrivateR2Key(key)) {
    return null;
  }

  return key;
}

function isHouseholdRoute(pathname: string): boolean {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/sync' ||
    pathname.startsWith('/sync/')
  );
}

function isMediaRoute(pathname: string): boolean {
  return pathname === '/media' || pathname.startsWith('/media/');
}

function forwardRequestWithAuth(request: Request, auth: HouseholdAuthContext): Request {
  const headers = new Headers(request.headers);
  // Strip any spoofed internal headers before attaching verified identity.
  for (const name of [...headers.keys()]) {
    if (name.toLowerCase().startsWith('x-fond-')) {
      headers.delete(name);
    }
  }
  headers.set(INTERNAL_HOUSEHOLD_HEADER, auth.householdId);
  headers.set(INTERNAL_USER_HEADER, auth.userId);
  return new Request(request, { headers });
}

/**
 * Builds the Cloudflare Worker `fetch` handler for Fond v2's household-scoped
 * sync backend, private R2 sanitized motion endpoint, and static asset fallback.
 */
export function createHouseholdWorkerHandler(
  deps: HouseholdWorkerDeps,
): HouseholdWorkerHandler {
  const motionKeyPrefix = deps.motionKeyPrefix ?? DEFAULT_MOTION_KEY_PREFIX;
  const maxMotionCacheSeconds = deps.maxMotionCacheSeconds ?? DEFAULT_MOTION_CACHE_SECONDS;

  return {
    async fetch(request: Request, env: HouseholdWorkerEnv): Promise<Response> {
      const url = new URL(request.url);
      const { pathname } = url;

      if (isHouseholdRoute(pathname)) {
        const auth = await deps.authenticate(request, env);
        if (auth === null) {
          return jsonError(401, 'Unauthorized');
        }
        if (!SAFE_HOUSEHOLD_ID.test(auth.householdId)) {
          return jsonError(403, 'Forbidden');
        }
        const doId = env.HOUSEHOLD_SYNC.idFromName(auth.householdId);
        const stub = env.HOUSEHOLD_SYNC.get(doId);
        return stub.fetch(forwardRequestWithAuth(request, auth));
      }

      if (isMediaRoute(pathname)) {
        const auth = await deps.authenticate(request, env);
        if (auth === null) {
          return jsonError(401, 'Unauthorized');
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return jsonError(405, 'Method Not Allowed');
        }

        const r2Key = resolveSanitizedMotionKey(request.url, motionKeyPrefix);
        if (r2Key === null) {
          return jsonError(403, 'Forbidden');
        }

        const object = await env.FOND_DATA.get(r2Key);
        if (object === null) {
          return jsonError(404, 'Not Found');
        }

        const headers = new Headers({
          'content-type': object.httpMetadata?.contentType ?? 'application/json; charset=utf-8',
          'cache-control':
            object.httpMetadata?.cacheControl ?? `private, max-age=${maxMotionCacheSeconds}`,
          'x-content-type-options': 'nosniff',
          etag: object.etag,
        });

        return new Response(request.method === 'HEAD' ? null : object.body, {
          status: 200,
          headers,
        });
      }

      return env.ASSETS.fetch(request);
    },
  };
}

export interface HouseholdSyncDOHandlers {
  readonly handleApi?: (
    request: Request,
    services: HouseholdSyncDOServices,
  ) => Promise<Response>;
  readonly handleSyncUpgrade?: (
    request: Request,
    services: HouseholdSyncDOServices,
  ) => Promise<Response>;
}

export interface HouseholdSyncDOServices {
  readonly db: DoSqliteClientService;
  readonly sql: SqlClient.SqlClient;
  readonly wake: WakeDoService;
}

/**
 * Per-household Cloudflare Durable Object backed by SQLite (`ctx.storage.sql`)
 * and wired to Effect 4's `DoSqliteClient` + `WakeDo` services.
 */
export class HouseholdSyncDO {
  readonly ctx: DurableObjectStateLike;
  readonly env: HouseholdWorkerEnv;
  private readonly handlers: HouseholdSyncDOHandlers;
  private servicesPromise: Promise<HouseholdSyncDOServices> | undefined;

  constructor(
    ctx: DurableObjectStateLike,
    env: HouseholdWorkerEnv,
    handlers: HouseholdSyncDOHandlers = {},
  ) {
    this.ctx = ctx;
    this.env = env;
    this.handlers = handlers;
  }

  /**
   * Lazily initializes this household DO's Effect 4 SQLite client and Wake
   * service, sharing the DO's `ctx.storage` and broadcasting post-commit wake
   * signals to any hibernated WebSocket clients tagged `'sync'`.
   */
  getServices(): Promise<HouseholdSyncDOServices> {
    if (this.servicesPromise === undefined) {
      const storage = this.ctx.storage;
      const broadcast = (signal: WakeDoSignal) => this.broadcastWakeToWebSockets(signal);
      this.servicesPromise = Effect.runPromise(
        Effect.gen(function* () {
          const db = yield* makeDoSqliteClient(storage);
          const wake = yield* makeDoWake(storage, {
            onBroadcast: broadcast,
          });
          return { db, sql: db, wake };
        }).pipe(Effect.provide(Reactivity.layer)),
      );
    }
    return this.servicesPromise;
  }

  broadcastWakeToWebSockets(signal: WakeDoSignal): void {
    const sockets = this.ctx.getWebSockets?.('sync') ?? [];
    if (sockets.length === 0) {
      return;
    }
    const payload = JSON.stringify({ type: 'wake', signal });
    for (const socket of sockets) {
      try {
        socket.send(payload);
      } catch {
        // Ignore closed/stale hibernated WebSockets; Cloudflare cleans them up on close/error.
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const services = await this.getServices();
    const url = new URL(request.url);

    if (url.pathname === '/sync' || url.pathname.startsWith('/sync/')) {
      if (this.handlers.handleSyncUpgrade !== undefined) {
        return this.handlers.handleSyncUpgrade(request, services);
      }
      const upgrade = request.headers.get('upgrade')?.toLowerCase();
      if (upgrade !== 'websocket') {
        return jsonError(426, 'Expected WebSocket upgrade');
      }
      return jsonError(501, 'Sync WebSocket upgrade handler not configured');
    }

    if (this.handlers.handleApi !== undefined) {
      return this.handlers.handleApi(request, services);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        durableObjectId: this.ctx.id.toString(),
        householdId: request.headers.get(INTERNAL_HOUSEHOLD_HEADER),
      }),
      {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    );
  }
}
