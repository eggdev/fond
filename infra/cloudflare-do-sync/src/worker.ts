/**
 * Production Cloudflare Worker + Durable Object entrypoint for Fond.
 *
 * Serves:
 * - `GET /health`
 * - `GET /api/workout/catalog`, `GET /api/workout/base-poses`, `GET /api/workout/motion/:id`
 * - `POST /api/workout/generate`, `POST /api/workout/adjust`
 * - `GET /media/motions/:id` (strictly sanitized from private R2 `fond-data/v2/sanitized/motions/`)
 * - `/api/auth/*` (lightweight email/password sessions stored in Durable Object SQLite)
 * - `GET /sync` (Clutch WebSocket RPC sync backed by Durable Object SQLite + Hibernation)
 * - Static Web UI (`apps/web/dist/client`) via Workers Static Assets (`env.ASSETS`)
 */

import * as Adjust from '../../../packages/workout/service/adjust.ts';
import * as AdjustParse from '../../../packages/workout/service/adjust-parse.ts';
import * as LibraryFilter from '../../../packages/workout/service/library-filter.ts';
import * as LibraryParse from '../../../packages/workout/service/library-parse.ts';
import * as Planner from '../../../packages/workout/service/planner.ts';
import * as Playback from '../../../packages/workout/service/playback.ts';
import * as HeartRateTypes from '../../../packages/workout/types/heart-rate.ts';
import type { RecentSessionSummary } from '../../../packages/workout/types/recent-load.ts';
import type { RecentVitalDay } from '../../../packages/workout/types/heart-rate.ts';
import * as WorkoutTypes from '../../../packages/workout/types/workout.ts';
import type {
  HouseholdEquipment,
  RideClassStyle,
  WorkoutArchetype,
} from '../../../packages/workout/types/workout.ts';
import { Effect, Schema } from 'effect';

import type { DurableObjectStateLike } from './do-sql-storage.ts';
import { createDoSyncBridge } from './do-sync-runtime.ts';
import type {
  CloudflareWebSocket,
  DoSyncBridge,
} from './do-sync-runtime.ts';
import {
  INTERNAL_HOUSEHOLD_HEADER,
  INTERNAL_USER_HEADER,
  isPrivateR2Key,
  resolveSanitizedMotionKey,
} from './household-do.ts';
import type { HouseholdWorkerEnv } from './household-do.ts';
import { applyFondDoSchema } from './migrations-sql.ts';
import { SANITIZED_R2_PREFIX, loadR2FitnessCatalog, loadR2MotionById } from './r2-catalog.ts';

declare const WebSocketPair: {
  new (): { 0: CloudflareWebSocket; 1: CloudflareWebSocket };
};

// Keep the existing SQLite account directory at its deployed name. It is never
// selected by a caller and does not grant membership to new accounts.
const AUTH_DIRECTORY = 'household-fond';
const SESSION_COOKIE_NAME = 'fond_session';
const SESSION_TAG_HEADER = 'x-fond-session-tag';

// Legacy registration gave every visitor the directory name. It establishes
// no shared membership. Keep those rows intact and scope each account to itself.
function householdOf(userId: string, organizationId: string): string {
  return organizationId === AUTH_DIRECTORY ? userId : organizationId;
}

const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,127}$/iu;

const isArchetype = Schema.is(WorkoutTypes.WorkoutArchetypeSchema);
const decodeSessionPlan = Schema.decodeUnknownEffect(WorkoutTypes.SessionPlanSchema);

function corsHeadersFor(request: Request): Record<string, string> {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = {
    'x-content-type-options': 'nosniff',
  };
  if (origin === new URL(request.url).origin) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-credentials'] = 'true';
    headers['access-control-allow-methods'] = 'GET, POST, OPTIONS, HEAD';
    headers['access-control-allow-headers'] =
      'content-type, authorization, x-dev-user-id, x-dev-organization-id';
    headers['vary'] = 'Origin';
  }
  return headers;
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeadersFor(request),
      ...extraHeaders,
      // A private browser cache can outlive logout and bypass the next session check.
      'cache-control': 'no-store',
    },
  });
}

function parseCookie(header: string | null, name: string): string | undefined {
  if (!header) {
    return undefined;
  }
  const prefix = `${name}=`;
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return undefined;
}

function extractSessionToken(request: Request): string | undefined {
  const auth = request.headers.get('authorization')?.trim();
  if (auth && /^Bearer\s+/iu.test(auth)) {
    const bearer = auth.replace(/^Bearer\s+/iu, '').trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }
  return parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
}

function seedFromDateString(
  dateStr: string | null | undefined,
  explicitSeed?: number | null,
): number {
  if (typeof explicitSeed === 'number' && Number.isFinite(explicitSeed)) {
    return Math.max(1, Math.round(Math.abs(explicitSeed)));
  }
  if (!dateStr) {
    return 1;
  }
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = Math.trunc(Math.imul(hash, 31) + (dateStr.codePointAt(i) ?? 0));
  }
  return Math.max(1, Math.abs(hash));
}

function extractRecentArchetypes(
  recentSessions: ReadonlyArray<unknown> | null | undefined,
): WorkoutArchetype[] {
  if (!recentSessions) {
    return [];
  }
  const out: WorkoutArchetype[] = [];
  for (const item of recentSessions) {
    if (typeof item === 'string' && isArchetype(item)) {
      out.push(item);
    } else if (LibraryParse.isRecord(item) && isArchetype(item['archetype'])) {
      out.push(item['archetype']);
    }
  }
  return out;
}

function extractRecentExerciseIds(
  recentSessions: ReadonlyArray<unknown> | null | undefined,
): string[] {
  if (!recentSessions) {
    return [];
  }
  const ids: string[] = [];
  for (const item of recentSessions) {
    if (!LibraryParse.isRecord(item)) {
      continue;
    }
    const rawIds = item['exerciseIds'];
    if (globalThis.Array.isArray(rawIds)) {
      for (const id of rawIds) {
        if (typeof id === 'string') {
          ids.push(id);
        }
      }
    }
  }
  return ids;
}

function resolveEquipment(
  provided: unknown,
  fallback: HouseholdEquipment,
): HouseholdEquipment {
  if (!LibraryParse.isRecord(provided)) {
    return fallback;
  }
  const parsed = LibraryParse.parseHouseholdEquipmentDocument(provided);
  return Object.keys(parsed).length > 0 ? parsed : fallback;
}

async function hashPassword(password: string, saltHex?: string): Promise<string> {
  const saltBytes =
    saltHex !== undefined
      ? new Uint8Array(
          saltHex.match(/.{1,2}/gu)?.map((byte) => Number.parseInt(byte, 16)) ?? [],
        )
      : crypto.getRandomValues(new Uint8Array(16));
  const salt = [...saltBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    key,
    256,
  );
  const digest = [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${salt}:${digest}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) {
    return false;
  }
  const candidate = await hashPassword(password, salt);
  return candidate === stored;
}

// The opaque bearer secret stays in the HttpOnly cookie. Only its digest is
// stored, so a session table entry cannot itself be used as a credential.
async function sessionDigest(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function makeSessionCookie(token: string, maxAgeSeconds: number): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

async function handleWorkoutApi(
  request: Request,
  pathname: string,
  env: HouseholdWorkerEnv,
): Promise<Response | null> {
  if (pathname === '/api/workout/catalog' && request.method === 'GET') {
    const catalog = await loadR2FitnessCatalog(env.FOND_DATA);
    const availableExercises = LibraryFilter.filterAvailableExercises(
      catalog.library,
      catalog.defaultEquipment,
    );
    return jsonResponse(
      request,
      {
        totalExercises: catalog.library.exercises.length,
        availableCount: availableExercises.length,
        exercises: availableExercises,
        householdEquipment: catalog.defaultEquipment,
        blockKinds: catalog.blockKinds,
        positionTransitions: catalog.positionTransitions,
      },
    );
  }

  if (pathname === '/api/workout/base-poses' && request.method === 'GET') {
    const catalog = await loadR2FitnessCatalog(env.FOND_DATA);
    return jsonResponse(request, catalog.basePoses);
  }

  if (pathname.startsWith('/api/workout/motion/') && (request.method === 'GET' || request.method === 'HEAD')) {
    const rawSegment = pathname.slice('/api/workout/motion/'.length).replace(/\/+$/u, '');
    let slug = '';
    try {
      slug = decodeURIComponent(rawSegment);
    } catch {
      return jsonResponse(
        request,
        { error: 'invalid-motion-id', message: 'Invalid URL encoding in motion id.' },
        400,
      );
    }
    const result = await loadR2MotionById(env.FOND_DATA, slug);
    if (!result.ok) {
      return jsonResponse(
        request,
        { error: result.error, message: result.message },
        result.status,
      );
    }
    if (request.method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          ...corsHeadersFor(request),
        },
      });
    }
    return jsonResponse(request, result.motion);
  }

  if (pathname === '/api/workout/generate' && request.method === 'POST') {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        request,
        { error: 'invalid-body', message: 'Invalid JSON request body.' },
        400,
      );
    }
    if (!LibraryParse.isRecord(body)) {
      return jsonResponse(
        request,
        { error: 'invalid-body', message: 'Request body must be a JSON object.' },
        400,
      );
    }

    const catalog = await loadR2FitnessCatalog(env.FOND_DATA);
    const equipment = resolveEquipment(body['householdEquipment'], catalog.defaultEquipment);
    const dateStr = typeof body['date'] === 'string' ? body['date'] : undefined;
    const explicitSeed = typeof body['seed'] === 'number' ? body['seed'] : undefined;
    const seed = seedFromDateString(dateStr, explicitSeed);
    const rawArchetype = body['archetype'];
    const archetype =
      typeof rawArchetype === 'string' && isArchetype(rawArchetype) ? rawArchetype : undefined;
    const rawRideStyle = body['rideStyle'];
    const isRideStyle = Schema.is(WorkoutTypes.RideClassStyleSchema);
    const rideStyle: RideClassStyle | undefined =
      typeof rawRideStyle === 'string' && isRideStyle(rawRideStyle) ? rawRideStyle : undefined;
    const isHrProfile = Schema.is(HeartRateTypes.HeartRateProfileInputSchema);
    const rawHrProfile = body['heartRateProfile'];
    const heartRateProfile = isHrProfile(rawHrProfile) ? rawHrProfile : undefined;
    const isVitalDay = Schema.is(HeartRateTypes.RecentVitalDaySchema);
    const recentVitals: RecentVitalDay[] = globalThis.Array.isArray(body['recentVitals'])
      ? body['recentVitals'].filter((v): v is RecentVitalDay => isVitalDay(v))
      : [];
    const rawMinutes = body['minutes'];
    const targetMinutes =
      typeof rawMinutes === 'number' && Number.isFinite(rawMinutes) ? rawMinutes : undefined;
    const recentSessions = globalThis.Array.isArray(body['recentSessions'])
      ? body['recentSessions']
      : undefined;
    const recentArchetypes = globalThis.Array.isArray(body['recentArchetypes'])
      ? body['recentArchetypes'].filter(
          (a): a is WorkoutArchetype => typeof a === 'string' && isArchetype(a),
        )
      : extractRecentArchetypes(recentSessions);
    const recentExerciseIds = globalThis.Array.isArray(body['recentExerciseIds'])
      ? body['recentExerciseIds'].filter((id): id is string => typeof id === 'string')
      : extractRecentExerciseIds(recentSessions);
    const recentSessionSummaries = (recentSessions ?? []).flatMap<RecentSessionSummary>((item) => {
      if (typeof item === 'string' && isArchetype(item)) {
        return [{ archetype: item }];
      }
      if (LibraryParse.isRecord(item) && isArchetype(item['archetype'])) {
        const dur = item['durationMinutes'];
        const tz = item['targetZone'];
        const rs = item['rideStyle'];
        const date = item['date'];
        const completedAt = item['completedAt'];
        return [
          {
            archetype: item['archetype'],
            ...(typeof date === 'string' && date.length > 0 ? { date } : {}),
            ...(typeof completedAt === 'string' && completedAt.length > 0 ? { completedAt } : {}),
            ...(typeof dur === 'number' && Number.isFinite(dur) ? { durationMinutes: dur } : {}),
            ...(tz === 1 || tz === 2 || tz === 3 || tz === 4 || tz === 5 ? { targetZone: tz } : {}),
            ...(typeof rs === 'string' && isRideStyle(rs) ? { rideStyle: rs } : {}),
          },
        ];
      }
      return [];
    });

    const targetDate =
      typeof body['date'] === 'string' && body['date'].length > 0 ? body['date'] : undefined;

    const generated = await Effect.runPromise(
      Planner.generateCohesiveSession(catalog.library, equipment, {
        ...(targetDate === undefined ? {} : { targetDate }),
        ...(archetype === undefined ? {} : { archetype }),
        ...(rideStyle === undefined ? {} : { rideStyle }),
        ...(targetMinutes === undefined ? {} : { targetMinutes }),
        ...(heartRateProfile === undefined ? {} : { heartRateProfile }),
        ...(recentVitals.length > 0 ? { recentVitals } : {}),
        recentArchetypes,
        ...(recentSessionSummaries.length > 0 ? { recentSessionSummaries } : {}),
        recentExerciseIds,
        seed,
      }).pipe(
        Effect.map((plan) => ({ ok: true as const, plan })),
        Effect.catchTags({
          PlanningError: (error) => Effect.succeed({ ok: false as const, message: error.message }),
          ValidationError: (error) => Effect.succeed({ ok: false as const, message: error.message }),
        }),
      ),
    );

    if (!generated.ok) {
      return jsonResponse(
        request,
        { error: 'generation-failed', message: generated.message },
        422,
      );
    }

    const constraintText =
      typeof body['constraintText'] === 'string' ? body['constraintText'].trim() : '';
    if (constraintText.length > 0) {
      const constraint = AdjustParse.parseConstraintText(constraintText);
      const adjusted = await Effect.runPromise(
        Adjust.adjustSessionPlan(generated.plan, catalog.library, equipment, constraint).pipe(
          Effect.map((res) => ({ ok: true as const, res })),
          Effect.catchTag('AdjustmentError', (error) =>
            Effect.succeed({ ok: false as const, message: error.message }),
          ),
        ),
      );
      if (!adjusted.ok) {
        return jsonResponse(
          request,
          { error: 'adjustment-failed', message: adjusted.message },
          422,
        );
      }
      const steps = Playback.compilePlaybackSteps(adjusted.res.plan, catalog.library);
      return jsonResponse(request, {
        plan: adjusted.res.plan,
        steps,
        swaps: adjusted.res.swaps,
        warnings: adjusted.res.warnings,
      });
    }

    const steps = Playback.compilePlaybackSteps(generated.plan, catalog.library);
    return jsonResponse(request, {
      plan: generated.plan,
      steps,
      swaps: [],
      warnings: [],
    });
  }

  if (pathname === '/api/workout/adjust' && request.method === 'POST') {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        request,
        { error: 'invalid-body', message: 'Invalid JSON request body.' },
        400,
      );
    }
    if (!LibraryParse.isRecord(body) || typeof body['constraintText'] !== 'string') {
      return jsonResponse(
        request,
        { error: 'invalid-body', message: 'Request body must include plan and constraintText.' },
        400,
      );
    }

    const decodedPlan = await Effect.runPromise(
      decodeSessionPlan(body['plan']).pipe(
        Effect.map((plan) => ({ ok: true as const, plan })),
        Effect.catch((error) =>
          Effect.succeed({ ok: false as const, message: `Invalid session plan: ${String(error)}` }),
        ),
      ),
    );
    if (!decodedPlan.ok) {
      return jsonResponse(request, { error: 'invalid-plan', message: decodedPlan.message }, 400);
    }

    const catalog = await loadR2FitnessCatalog(env.FOND_DATA);
    const equipment = resolveEquipment(body['householdEquipment'], catalog.defaultEquipment);
    const constraint = AdjustParse.parseConstraintText(body['constraintText']);

    const adjusted = await Effect.runPromise(
      Adjust.adjustSessionPlan(decodedPlan.plan, catalog.library, equipment, constraint).pipe(
        Effect.map((res) => ({ ok: true as const, res })),
        Effect.catchTag('AdjustmentError', (error) =>
          Effect.succeed({ ok: false as const, message: error.message }),
        ),
      ),
    );
    if (!adjusted.ok) {
      return jsonResponse(
        request,
        { error: 'adjustment-failed', message: adjusted.message },
        422,
      );
    }

    const steps = Playback.compilePlaybackSteps(adjusted.res.plan, catalog.library);
    return jsonResponse(request, {
      plan: adjusted.res.plan,
      steps,
      swaps: adjusted.res.swaps,
      warnings: adjusted.res.warnings,
    });
  }

  return null;
}

/**
 * Per-household Cloudflare Durable Object backed by SQLite (`ctx.storage.sql`)
 * running the full Clutch sync engine (`EventLog`, `feed`, `Settle`, `SyncGroups`)
 * over Durable Object WebSocket Hibernation, plus household auth sessions.
 */
export class FondHouseholdSyncDO {
  readonly ctx: DurableObjectStateLike;
  readonly env: HouseholdWorkerEnv;
  private bridgePromise: Promise<DoSyncBridge> | undefined;

  constructor(ctx: DurableObjectStateLike, env: HouseholdWorkerEnv) {
    this.ctx = ctx;
    this.env = env;
  }

  private getBridge(): Promise<DoSyncBridge> {
    if (this.bridgePromise === undefined) {
      this.bridgePromise = createDoSyncBridge(this.ctx);
    }
    return this.bridgePromise;
  }

  private lookupSession(token: string): { userId: string; organizationId: string; email: string; name: string } | null {
    applyFondDoSchema(this.ctx.storage.sql);
    const now = Date.now();
    const rows = this.ctx.storage.sql
      .exec<{ user_id: string; organization_id: string; email: string; name: string }>(
        `SELECT s.user_id, s.organization_id, u.email, u.name
         FROM fond_auth_sessions s
         JOIN fond_auth_users u ON u.id = s.user_id AND u.organization_id = s.organization_id
         WHERE s.token = ? AND s.expires_at > ?
         LIMIT 1`,
        token,
        now,
      )
      .toArray();
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      userId: row.user_id,
      organizationId: householdOf(row.user_id, row.organization_id),
      email: row.email,
      name: row.name,
    };
  }

  private async handleAuth(request: Request, pathname: string): Promise<Response> {
    applyFondDoSchema(this.ctx.storage.sql);
    const authRequired = !(
      this.env['ENVIRONMENT'] !== 'production' && this.env['ALLOW_DEV_IDENTITY'] === 'true'
    );

    if (pathname === '/api/auth/get-session' && request.method === 'GET') {
      const token = extractSessionToken(request);
      if (!token) {
        return jsonResponse(request, { session: null, user: null, authRequired }, 200);
      }
      const found = this.lookupSession(await sessionDigest(token));
      if (!found) {
        return jsonResponse(request, { session: null, user: null, authRequired }, 200);
      }
      return jsonResponse(request, {
        session: { token: 'active', userId: found.userId },
        user: {
          id: found.userId,
          email: found.email,
          name: found.name,
          organizationId: found.organizationId,
        },
        authRequired,
      });
    }

    if (pathname === '/api/auth/activate-session' && request.method === 'POST') {
      const token = extractSessionToken(request);
      if (!token) {
        return jsonResponse(request, { message: 'Missing session token.' }, 401);
      }
      const found = this.lookupSession(await sessionDigest(token));
      if (!found) {
        return jsonResponse(request, { message: 'Session expired. Sign in again.' }, 401);
      }
      return jsonResponse(
        request,
        {
          user: {
            id: found.userId,
            email: found.email,
            name: found.name,
            organizationId: found.organizationId,
          },
          sessionToken: token,
        },
        200,
        { 'set-cookie': makeSessionCookie(token, 60 * 60 * 24 * 30) },
      );
    }

    if (pathname === '/api/auth/sign-up/email' && request.method === 'POST') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(request, { message: 'Invalid JSON body.' }, 400);
      }
      if (!LibraryParse.isRecord(body)) {
        return jsonResponse(request, { message: 'Invalid sign-up payload.' }, 400);
      }
      const email = typeof body['email'] === 'string' ? body['email'].trim().toLowerCase() : '';
      const password = typeof body['password'] === 'string' ? body['password'] : '';
      const name = typeof body['name'] === 'string' && body['name'].trim() ? body['name'].trim() : email;
      if (!email.includes('@') || password.length < 8) {
        return jsonResponse(
          request,
          { message: 'Enter a valid email and a password of at least 8 characters.' },
          400,
        );
      }
      const existing = this.ctx.storage.sql
        .exec<{ id: string }>(`SELECT id FROM fond_auth_users WHERE email = ? LIMIT 1`, email)
        .toArray();
      if (existing.length > 0) {
        return jsonResponse(request, { message: 'An account with this email already exists.' }, 409);
      }
      const userId = crypto.randomUUID();
      const organizationId = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      const now = Date.now();
      const token = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
      const expiresAt = now + 1000 * 60 * 60 * 24 * 30;
      this.ctx.storage.sql.exec(
        `INSERT INTO fond_auth_users (id, email, name, organization_id, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        userId,
        email,
        name,
        organizationId,
        passwordHash,
        now,
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO fond_auth_sessions (token, user_id, organization_id, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        await sessionDigest(token),
        userId,
        organizationId,
        expiresAt,
        now,
      );
      return jsonResponse(
        request,
        { user: { id: userId, email, name, organizationId }, sessionToken: token },
        200,
        { 'set-cookie': makeSessionCookie(token, 60 * 60 * 24 * 30) },
      );
    }

    if (pathname === '/api/auth/sign-in/email' && request.method === 'POST') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(request, { message: 'Invalid JSON body.' }, 400);
      }
      if (!LibraryParse.isRecord(body)) {
        return jsonResponse(request, { message: 'Invalid sign-in payload.' }, 400);
      }
      const email = typeof body['email'] === 'string' ? body['email'].trim().toLowerCase() : '';
      const password = typeof body['password'] === 'string' ? body['password'] : '';
      const rows = this.ctx.storage.sql
        .exec<{ id: string; email: string; name: string; organization_id: string; password_hash: string }>(
          `SELECT id, email, name, organization_id, password_hash
           FROM fond_auth_users WHERE email = ? LIMIT 1`,
          email,
        )
        .toArray();
      const user = rows[0];
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return jsonResponse(request, { message: 'Invalid email or password.' }, 401);
      }
      const now = Date.now();
      const token = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
      const expiresAt = now + 1000 * 60 * 60 * 24 * 30;
      this.ctx.storage.sql.exec(
        `INSERT INTO fond_auth_sessions (token, user_id, organization_id, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        await sessionDigest(token),
        user.id,
        user.organization_id,
        expiresAt,
        now,
      );
      return jsonResponse(
        request,
        {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            organizationId: householdOf(user.id, user.organization_id),
          },
          sessionToken: token,
        },
        200,
        { 'set-cookie': makeSessionCookie(token, 60 * 60 * 24 * 30) },
      );
    }

    if (pathname === '/api/auth/sign-out' && request.method === 'POST') {
      const token = extractSessionToken(request);
      const cookieToken = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
      if (token) {
        const digest = await sessionDigest(token);
        const session = this.lookupSession(digest);
        this.ctx.storage.sql.exec(`DELETE FROM fond_auth_sessions WHERE token = ?`, digest);
        if (session) {
          const namespace = this.env.HOUSEHOLD_SYNC;
          const household = namespace.get(namespace.idFromName(session.organizationId));
          await household.fetch(new Request(new URL('/internal/sign-out', request.url), {
            method: 'POST',
            headers: { [SESSION_TAG_HEADER]: digest },
          }));
        }
      }
      const clearCookie = !cookieToken || cookieToken === token;
      return jsonResponse(
        request,
        { ok: true },
        200,
        clearCookie ? { 'set-cookie': makeSessionCookie('', 0) } : {},
      );
    }

    return jsonResponse(request, { error: 'not-found', message: 'Auth route not found.' }, 404);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // This route is reachable only through the Durable Object binding.
    if (pathname === '/internal/sign-out' && request.method === 'POST') {
      const tag = request.headers.get(SESSION_TAG_HEADER);
      if (tag) {
        for (const socket of this.ctx.getWebSockets?.(tag) ?? []) {
          await (await this.bridgePromise)?.handleClose(socket);
          socket.close?.(4401, 'Signed out');
        }
      }
      return new Response(null, { status: 204 });
    }

    if (pathname.startsWith('/api/auth/')) {
      return this.handleAuth(request, pathname);
    }

    if (pathname === '/sync' || pathname.startsWith('/sync/')) {
      const upgrade = request.headers.get('upgrade')?.toLowerCase();
      if (upgrade !== 'websocket') {
        return jsonResponse(request, { error: 'Expected WebSocket upgrade' }, 426);
      }

      const householdId = request.headers.get(INTERNAL_HOUSEHOLD_HEADER);
      const userId = request.headers.get(INTERNAL_USER_HEADER);
      if (!householdId || !userId) {
        return jsonResponse(request, { error: 'Unauthorized' }, 401);
      }
      const bridge = await this.getBridge();
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      const tag = request.headers.get(SESSION_TAG_HEADER);
      this.ctx.acceptWebSocket?.(server, tag ? ['sync', tag] : ['sync']);
      bridge.attachSocket(server, { organizationId: householdId, userId });

      return new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit);
    }

    return jsonResponse(request, { error: 'Not Found' }, 404);
  }

  async webSocketMessage(ws: CloudflareWebSocket, message: string | ArrayBuffer): Promise<void> {
    const bridge = await this.getBridge();
    await bridge.handleMessage(ws, message);
  }

  async webSocketClose(ws: CloudflareWebSocket): Promise<void> {
    const bridge = await this.getBridge();
    await bridge.handleClose(ws);
  }

  async webSocketError(ws: CloudflareWebSocket): Promise<void> {
    const bridge = await this.getBridge();
    await bridge.handleClose(ws);
  }
}

type Actor = { householdId: string; userId: string; sessionTag?: string };

function hasIdentityOverride(request: Request, url: URL): boolean {
  const override = /^(?:x[-_]?)?(?:dev|fond)[-_]?(?:user|organization|household|actor|identity)/iu;
  return [...request.headers.keys()].some((name) => /^(?:x-dev-|x-fond-)/iu.test(name)) ||
    [...url.searchParams.keys()].some((name) => override.test(name) || /^(userId|actor)$/iu.test(name)) ||
    (request.headers.get('cookie') ?? '').split(';').some((part) => override.test(part.trim()));
}

function requestedOtherHousehold(request: Request, url: URL, householdId: string): boolean {
  const pathId = /^\/(?:sync|api\/households?)\/([^/]+)/u.exec(url.pathname)?.[1];
  const ids = [pathId, request.headers.get('x-household-id'), request.headers.get('x-organization-id')];
  for (const [name, value] of url.searchParams) {
    if (/^(?:household|organization)(?:[-_]?id)?$/iu.test(name)) ids.push(value);
  }
  return ids.some((id) => id != null && id !== householdId);
}

function authDirectory(env: HouseholdWorkerEnv) {
  return env.HOUSEHOLD_SYNC.get(env.HOUSEHOLD_SYNC.idFromName(AUTH_DIRECTORY));
}

async function verifiedActor(request: Request, env: HouseholdWorkerEnv): Promise<Actor | null> {
  const token = extractSessionToken(request);
  if (!token) return null;
  // Consult the fixed account directory before addressing any tenant object.
  const session = await authDirectory(env).fetch(new Request(new URL('/api/auth/get-session', request.url), {
    headers: { authorization: `Bearer ${token}` },
  }));
  if (!session.ok) return null;
  const body: unknown = await session.json();
  if (!LibraryParse.isRecord(body) || !LibraryParse.isRecord(body['user'])) return null;
  const { id, organizationId } = body['user'];
  if (typeof id !== 'string' || !SAFE_ID.test(id) ||
      typeof organizationId !== 'string' || !SAFE_ID.test(organizationId)) return null;
  return { userId: id, householdId: organizationId, sessionTag: await sessionDigest(token) };
}

function devActor(request: Request): Actor {
  const org = request.headers.get('x-dev-organization-id')?.trim();
  const user = request.headers.get('x-dev-user-id')?.trim();
  return {
    householdId: org && SAFE_ID.test(org) ? org : 'dev-household',
    userId: user && SAFE_ID.test(user) ? user : 'local-athlete',
  };
}

function forwardWithVerifiedActor(
  request: Request,
  actor: Actor,
): Request {
  const headers = new Headers(request.headers);
  for (const name of [...headers.keys()]) {
    if (name.toLowerCase().startsWith('x-fond-')) {
      headers.delete(name);
    }
  }
  headers.delete('cookie');
  headers.delete('authorization');
  if (actor.sessionTag) headers.set(SESSION_TAG_HEADER, actor.sessionTag);
  headers.set(INTERNAL_HOUSEHOLD_HEADER, actor.householdId);
  headers.set(INTERNAL_USER_HEADER, actor.userId);
  return new Request(request, { headers });
}

export default {
  async fetch(request: Request, env: HouseholdWorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === 'www.fond.sh') {
      return Response.redirect(`https://fond.sh${url.pathname}${url.search}`, 301);
    }
    const { pathname } = url;
    if (pathname === '/health' && (request.method === 'GET' || request.method === 'HEAD')) {
      return jsonResponse(request, {
        ok: true,
        service: 'fond',
        sha: env['BUILD_COMMIT'] ?? 'local',
        environment: env['ENVIRONMENT'] ?? 'unknown',
      });
    }

    if (pathname === '/health') return jsonResponse(request, { error: 'Method Not Allowed' }, 405);
    if (!/^\/(?:api|sync|media)(?:\/|$)/u.test(pathname)) return env.ASSETS.fetch(request);
    const allowDev = env['ENVIRONMENT'] !== 'production' && env['ALLOW_DEV_IDENTITY'] === 'true';
    if (!allowDev && hasIdentityOverride(request, url)) {
      return jsonResponse(request, { error: 'Unauthorized' }, 401);
    }
    const origin = request.headers.get('origin');
    if (!allowDev && origin && origin !== url.origin && origin !== env['SYNC_PUBLIC_ORIGIN']) {
      return jsonResponse(request, { error: 'Forbidden' }, 403);
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeadersFor(request) });
    }
    if (pathname.startsWith('/api/auth/')) {
      return authDirectory(env).fetch(request);
    }

    const actor = allowDev ? devActor(request) : await verifiedActor(request, env);
    if (!actor) return jsonResponse(request, { error: 'Unauthorized' }, 401);
    if (requestedOtherHousehold(request, url, actor.householdId)) {
      return jsonResponse(request, { error: 'Forbidden' }, 403);
    }

    if (pathname.startsWith('/api/workout/')) {
      const handled = await handleWorkoutApi(request, pathname, env);
      if (handled !== null) {
        return handled;
      }
      return jsonResponse(request, { error: 'not-found', message: 'Workout route not found.' }, 404);
    }

    if (pathname === '/sync' || pathname.startsWith('/sync/')) {
      const stub = env.HOUSEHOLD_SYNC.get(env.HOUSEHOLD_SYNC.idFromName(actor.householdId));
      return stub.fetch(forwardWithVerifiedActor(request, actor));
    }

    if (pathname === '/media' || pathname.startsWith('/media/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return jsonResponse(request, { error: 'Method Not Allowed' }, 405);
      }
      if (isPrivateR2Key(pathname) || pathname.toLowerCase().includes('current/') || pathname.toLowerCase().includes('history/')) {
        return jsonResponse(request, { error: 'Forbidden' }, 403);
      }
      const r2Key = resolveSanitizedMotionKey(request.url, `${SANITIZED_R2_PREFIX}motions/`);
      if (r2Key === null) {
        return jsonResponse(request, { error: 'Forbidden' }, 403);
      }
      const object = await env.FOND_DATA.get(r2Key);
      if (object === null) {
        return jsonResponse(request, { error: 'Not Found' }, 404);
      }
      const stripped = LibraryParse.stripSourceKeys(await object.json());
      if (request.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            etag: object.etag,
            ...corsHeadersFor(request),
          },
        });
      }
      return jsonResponse(request, stripped, 200, { etag: object.etag });
    }

    return jsonResponse(request, { error: 'Not Found' }, 404);
  },
};
