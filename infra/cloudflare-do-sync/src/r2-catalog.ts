/**
 * Strictly sanitized R2 catalog & motion loader for Fond v2 Cloudflare Worker.
 *
 * Only reads from the dedicated sanitized prefix (`v2/sanitized/`).
 * Private/raw prefixes (`sources/`, `mobility-bundle`, `sugarwod-catalyst`,
 * `current/`, `history/`, or any `*_source` key) are never read or returned.
 */

import * as Library from '../../../packages/workout/service/library.ts';
import type { SanitizedLibrary } from '../../../packages/workout/service/library.ts';
import * as LibraryParse from '../../../packages/workout/service/library-parse.ts';
import type { HouseholdEquipment } from '../../../packages/workout/types/workout.ts';
import { Effect } from 'effect';

import type { R2Bucket } from './do-sql-storage.ts';
import { isPrivateR2Key } from './household-do.ts';

export const SANITIZED_R2_PREFIX = 'v2/sanitized/';
const SAFE_MOTION_SLUG = /^[a-z0-9][a-z0-9-]{0,127}$/u;

export interface R2FitnessCatalog {
  readonly library: SanitizedLibrary;
  readonly defaultEquipment: HouseholdEquipment;
  readonly blockKinds: unknown;
  readonly positionTransitions: unknown;
  readonly basePoses: unknown;
}

let cachedCatalog: R2FitnessCatalog | null = null;
let catalogInFlight: Promise<R2FitnessCatalog> | null = null;
const cachedMotions = new Map<string, unknown>();

function assertSanitizedKey(key: string): void {
  const lower = key.toLowerCase();
  if (
    !lower.startsWith(SANITIZED_R2_PREFIX) ||
    isPrivateR2Key(key) ||
    lower.includes('current/') ||
    lower.includes('history/') ||
    lower.includes('mobility-bundle') ||
    lower.includes('sugarwod-catalyst')
  ) {
    throw new Error(`Blocked R2 key outside sanitized prefix: ${key}`);
  }
}

async function readSanitizedR2Json(bucket: R2Bucket, relativePath: string): Promise<unknown> {
  const key = `${SANITIZED_R2_PREFIX}${relativePath.replace(/^\/+/u, '')}`;
  assertSanitizedKey(key);
  const obj = await bucket.get(key);
  if (obj === null) {
    throw new Error(`Missing sanitized R2 object: ${key}`);
  }
  const raw = await obj.json();
  return LibraryParse.stripSourceKeys(raw);
}

export async function loadR2FitnessCatalog(bucket: R2Bucket): Promise<R2FitnessCatalog> {
  if (cachedCatalog !== null) {
    return cachedCatalog;
  }
  if (catalogInFlight !== null) {
    return catalogInFlight;
  }
  catalogInFlight = (async () => {
    const [rawExercisesDoc, rawBlockKinds, rawTransitions, rawEquipment, rawBasePoses] =
      await Promise.all([
        readSanitizedR2Json(bucket, 'exercises.sanitized.json'),
        readSanitizedR2Json(bucket, 'block_kinds.json'),
        readSanitizedR2Json(bucket, 'position_transitions.json'),
        readSanitizedR2Json(bucket, 'equipment.json'),
        readSanitizedR2Json(bucket, 'base_poses.json'),
      ]);

    const library = await Effect.runPromise(
      Library.buildLibraryFromData({
        rawExercisesDoc,
        rawBlockKinds,
        rawTransitions,
      }),
    );
    const defaultEquipment = LibraryParse.parseHouseholdEquipmentDocument(rawEquipment);
    const loaded: R2FitnessCatalog = {
      library,
      defaultEquipment,
      blockKinds: LibraryParse.stripSourceKeys(rawBlockKinds),
      positionTransitions: LibraryParse.stripSourceKeys(rawTransitions),
      basePoses: LibraryParse.stripSourceKeys(rawBasePoses),
    };
    cachedCatalog = loaded;
    return loaded;
  })().finally(() => {
    catalogInFlight = null;
  });

  return catalogInFlight;
}

export type MotionLoadResult =
  | { readonly ok: true; readonly motion: unknown }
  | { readonly ok: false; readonly status: 400 | 403 | 404; readonly error: string; readonly message: string };

export async function loadR2MotionById(bucket: R2Bucket, rawSlug: string): Promise<MotionLoadResult> {
  const normalized = rawSlug.endsWith('.json') ? rawSlug.slice(0, -'.json'.length) : rawSlug;
  if (isPrivateR2Key(rawSlug) || isPrivateR2Key(normalized)) {
    return {
      ok: false,
      status: 403,
      error: 'forbidden-motion-id',
      message: 'Requested motion path is not allowed.',
    };
  }
  if (!SAFE_MOTION_SLUG.test(normalized)) {
    return {
      ok: false,
      status: 400,
      error: 'invalid-motion-id',
      message: 'Motion id must be a lowercase kebab-case slug matching /^[a-z0-9-]+$/.',
    };
  }
  if (cachedMotions.has(normalized)) {
    return { ok: true, motion: cachedMotions.get(normalized) };
  }

  const key = `${SANITIZED_R2_PREFIX}motions/${normalized}.json`;
  assertSanitizedKey(key);
  const obj = await bucket.get(key);
  if (obj === null) {
    return {
      ok: false,
      status: 404,
      error: 'motion-not-found',
      message: `Motion '${normalized}' was not found.`,
    };
  }
  const parsed = LibraryParse.stripSourceKeys(await obj.json());
  if (cachedMotions.size > 200) {
    const oldest = cachedMotions.keys().next().value;
    if (oldest !== undefined) {
      cachedMotions.delete(oldest);
    }
  }
  cachedMotions.set(normalized, parsed);
  return { ok: true, motion: parsed };
}
