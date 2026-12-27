import * as AthCrypto from '@repo/workout/types/ath-crypto';
import type {
  DoseMode,
  PlanBlock,
  PlanItem,
  PlaybackPacing,
  PlaybackStep,
  SessionPlan,
  WorkoutArchetype,
} from '@repo/workout/types/workout';

const ARCHETYPE_BY_KEY: Readonly<globalThis.Record<string, WorkoutArchetype>> = {
  lower_strength: 'lower_strength',
  upper_push_pull: 'upper_push_pull',
  flow_mobility: 'flow_mobility',
  posterior_conditioning: 'posterior_conditioning',
  peloton_ride: 'peloton_ride',
};

export function isPlainRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

export function containsSourceIdDeep(value: unknown): boolean {
  if (!isPlainRecord(value)) {
    if (globalThis.Array.isArray(value)) {
      return value.some(containsSourceIdDeep);
    }
    return false;
  }
  for (const [k, v] of Object.entries(value)) {
    if (k === 'source_id' || containsSourceIdDeep(v)) {
      return true;
    }
  }
  return false;
}

export function verifyManifestDigest(
  manifestRaw: unknown,
  athleteBytes: Uint8Array,
): string | null {
  if (!isPlainRecord(manifestRaw)) {
    return 'Manifest file is invalid. Check export-manifest.json and try again.';
  }
  const { files } = manifestRaw;
  if (!globalThis.Array.isArray(files)) {
    return 'Manifest is missing its file list. Check export-manifest.json and try again.';
  }
  const entry = files.find(
    (item): item is globalThis.Record<string, unknown> =>
      isPlainRecord(item) && item['file'] === 'athlete.ath.json',
  );
  if (!entry) {
    return null;
  }
  if (typeof entry['byte_count'] === 'number' && entry['byte_count'] !== athleteBytes.length) {
    return `Manifest byte count (${entry['byte_count']}) does not match athlete.ath.json (${athleteBytes.length}). Check the package with ath check and try again.`;
  }
  if (typeof entry['sha256'] === 'string') {
    const actualSha = AthCrypto.sha256Hex(athleteBytes);
    if (actualSha !== entry['sha256']) {
      return 'Manifest checksum does not match athlete.ath.json. Check the package with ath check and try again.';
    }
  }
  return null;
}

export async function unwrapPackageBytes(
  rawInput: string | Uint8Array,
): Promise<
  | { readonly ok: true; readonly athleteText: string }
  | { readonly ok: false; readonly message: string }
> {
  if (rawInput instanceof Uint8Array) {
    const zipFiles = await AthCrypto.extractFilesFromZip(rawInput);
    if (zipFiles !== null) {
      const athleteBytes = zipFiles.get('athlete.ath.json');
      if (!athleteBytes) {
        return {
          ok: false,
          message:
            'This zip archive contains no athlete.ath.json file. Choose an Athletic Standard export zip and try again.',
        };
      }
      const manifestBytes = zipFiles.get('export-manifest.json');
      if (manifestBytes) {
        try {
          const manifestObj: unknown = JSON.parse(new TextDecoder().decode(manifestBytes));
          const digestErr = verifyManifestDigest(manifestObj, athleteBytes);
          if (digestErr !== null) {
            return { ok: false, message: digestErr };
          }
        } catch {
          return {
            ok: false,
            message: 'export-manifest.json in the zip archive is not valid JSON.',
          };
        }
      }
      return { ok: true, athleteText: new TextDecoder().decode(athleteBytes) };
    }
    return { ok: true, athleteText: new TextDecoder().decode(rawInput) };
  }
  return { ok: true, athleteText: rawInput };
}

export function inferArchetype(
  rawSport: unknown,
  rawActivity: unknown,
  rawMachine: unknown,
  extensionArchetype: unknown,
): WorkoutArchetype {
  const fromExt =
    typeof extensionArchetype === 'string' ? ARCHETYPE_BY_KEY[extensionArchetype] : undefined;
  if (fromExt !== undefined) {
    return fromExt;
  }
  if (rawSport === 'cycling' || rawMachine === 'stationary_bike') {
    return 'peloton_ride';
  }
  if (rawSport === 'functional_fitness' || rawSport === 'running' || rawSport === 'rowing') {
    return 'posterior_conditioning';
  }
  const label = `${typeof rawActivity === 'string' ? rawActivity : ''}`.toLowerCase();
  if (/yoga|mobility|stretch|flow|pilates|recover/u.test(label)) {
    return 'flow_mobility';
  }
  if (/upper|push|pull|press|bench/u.test(label)) {
    return 'upper_push_pull';
  }
  if (/cycle|ride|bike|peloton|spin/u.test(label)) {
    return 'peloton_ride';
  }
  if (/hyrox|crossfit|metcon|amrap|emom|conditioning|run|row/u.test(label)) {
    return 'posterior_conditioning';
  }
  return 'lower_strength';
}

export function calendarDateOf(isoOrDate: unknown): string | null {
  if (typeof isoOrDate !== 'string') {
    return null;
  }
  const match = /^(\d{4}-\d{2}-\d{2})/u.exec(isoOrDate.trim());
  return match?.[1] ?? null;
}

export function clampTitle(raw: unknown, fallback: string): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  const chosen = clean.length > 0 ? clean : fallback;
  return chosen.slice(0, 140);
}

function resolveBlockKindFromRole(role: unknown): 'warm_up' | 'cool_down' | 'flow' {
  if (role === 'warm_up') {
    return 'warm_up';
  }
  if (role === 'cool_down') {
    return 'cool_down';
  }
  return 'flow';
}

function resolveWorkSeconds(rawDuration: unknown, reps: number | undefined): number | undefined {
  if (typeof rawDuration === 'number' && rawDuration > 0) {
    return Math.round(rawDuration);
  }
  if (reps === undefined) {
    return 60;
  }
  return undefined;
}

function compileChildBlockItem(options: {
  readonly sessionId: string;
  readonly blockId: string;
  readonly blockKind: 'warm_up' | 'cool_down' | 'flow';
  readonly blockTitle: string;
  readonly child: globalThis.Record<string, unknown>;
  readonly childIndex: number;
  readonly stepIndex: number;
}): { readonly item: PlanItem; readonly step: PlaybackStep } {
  const { child, childIndex, blockTitle, blockId, blockKind, sessionId, stepIndex } = options;
  const itemTitle = clampTitle(
    child['title'] ?? child['movement'],
    `${blockTitle} ${childIndex + 1}`,
  );
  const slug =
    itemTitle
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/^-+|-+$/gu, '') || `movement-${childIndex + 1}`;
  const reps =
    typeof child['planned_reps'] === 'number' && child['planned_reps'] > 0
      ? Math.round(child['planned_reps'])
      : undefined;
  const workS = resolveWorkSeconds(child['planned_duration_s'], reps);
  const pacing: PlaybackPacing = reps === undefined ? 'timed' : 'self_paced';
  const mode: DoseMode = reps === undefined ? 'work_time' : 'reps';
  const rawInstructions = child['instructions'];
  const cues =
    typeof rawInstructions === 'string' && rawInstructions.trim().length > 0
      ? [rawInstructions.trim()]
      : [`Imported from Athletic Standard (${blockTitle}).`];

  return {
    item: {
      exerciseId: slug,
      mode,
      ...(reps === undefined ? {} : { reps }),
      ...(workS === undefined ? {} : { workS }),
    },
    step: {
      index: stepIndex,
      id: `${sessionId}-step-${stepIndex + 1}`,
      blockId,
      blockKind,
      blockTitle,
      stepKind: 'exercise',
      pacing,
      title: itemTitle,
      exerciseId: slug,
      motionId: null,
      animationStatus: 'none',
      side: 'both',
      ...(reps === undefined ? {} : { targetReps: reps }),
      plannedSeconds: workS ?? Math.max(20, (reps ?? 10) * 3),
      cues,
      audio: { introCue: itemTitle },
    },
  };
}

export function buildPlayablePlanEnvelope(options: {
  readonly id: string;
  readonly title: string;
  readonly archetype: WorkoutArchetype;
  readonly durationMinutes: number;
  readonly rawBlocks?: ReadonlyArray<unknown>;
}): string {
  const blocks: PlanBlock[] = [];
  const steps: PlaybackStep[] = [];
  const rawList = options.rawBlocks ?? [];
  let stepIndex = 0;

  for (let bIdx = 0; bIdx < rawList.length; bIdx++) {
    const rawBlock = rawList[bIdx];
    if (!isPlainRecord(rawBlock)) {
      continue;
    }
    const blockId = `ath-block-${bIdx + 1}`;
    const blockTitle = clampTitle(rawBlock['title'], `Block ${bIdx + 1}`);
    const blockKind = resolveBlockKindFromRole(rawBlock['block_role']);
    const childList = globalThis.Array.isArray(rawBlock['blocks'])
      ? rawBlock['blocks']
      : [rawBlock];
    const items: PlanItem[] = [];
    const plainChildren = childList.filter(isPlainRecord);
    for (let cIdx = 0; cIdx < plainChildren.length; cIdx++) {
      const child = plainChildren[cIdx];
      if (!child) {
        continue;
      }
      const compiled = compileChildBlockItem({
        sessionId: options.id,
        blockId,
        blockKind,
        blockTitle,
        child,
        childIndex: cIdx,
        stepIndex,
      });
      items.push(compiled.item);
      steps.push(compiled.step);
      stepIndex += 1;
    }
    if (items.length > 0) {
      blocks.push({ id: blockId, kind: blockKind, title: blockTitle, items });
    }
  }

  if (blocks.length === 0) {
    const seconds = Math.max(60, options.durationMinutes * 60);
    blocks.push({
      id: 'ath-block-1',
      kind: 'flow',
      title: options.title,
      items: [{ exerciseId: 'imported-session', mode: 'work_time', workS: seconds }],
    });
    steps.push({
      index: 0,
      id: `${options.id}-step-1`,
      blockId: 'ath-block-1',
      blockKind: 'flow',
      blockTitle: options.title,
      stepKind: 'exercise',
      pacing: 'timed',
      title: options.title,
      exerciseId: 'imported-session',
      motionId: null,
      animationStatus: 'none',
      side: 'both',
      plannedSeconds: seconds,
      cues: ['Imported from your Athletic Standard record.'],
      audio: { introCue: options.title },
    });
  }

  const plan: SessionPlan = {
    id: options.id,
    title: options.title,
    archetype: options.archetype,
    targetMinutes: options.durationMinutes,
    estimatedSeconds: options.durationMinutes * 60,
    focusAreas: ['imported'],
    blocks,
  };
  return JSON.stringify({ plan, steps });
}
