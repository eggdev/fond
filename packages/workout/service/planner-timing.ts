import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import type {
  DoseMode,
  EquipmentRequirement,
  HouseholdEquipment,
  PlanBlock,
  PlanItem,
  PlanItemSides,
  SanitizedExercise,
  SideMode,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import { Match } from 'effect';

export const DEFAULT_ARCHETYPE_ROTATION: ReadonlyArray<WorkoutArchetype> = [
  'lower_strength',
  'upper_push_pull',
  'pilates_core',
  'flow_mobility',
  'posterior_conditioning',
  'peloton_ride',
];

const ARCHETYPE_FOCUS_GROUP: Readonly<globalThis.Record<WorkoutArchetype, string>> = {
  lower_strength: 'lower',
  upper_push_pull: 'upper',
  pilates_core: 'core_pilates',
  flow_mobility: 'mobility',
  posterior_conditioning: 'lower',
  peloton_ride: 'lower',
};

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function chooseNextArchetype(
  recentArchetypes: ReadonlyArray<WorkoutArchetype>,
  preferred?: ReadonlyArray<WorkoutArchetype>,
): WorkoutArchetype {
  const pool: WorkoutArchetype[] = [];
  const source =
    preferred !== undefined && preferred.length > 0 ? preferred : DEFAULT_ARCHETYPE_ROTATION;
  for (const arch of source) {
    if (!pool.includes(arch)) {
      pool.push(arch);
    }
  }
  const firstPool = pool[0] ?? 'lower_strength';
  if (pool.length <= 1 || recentArchetypes.length === 0) {
    return firstPool;
  }

  const last = recentArchetypes.at(-1);
  if (last === undefined) {
    return firstPool;
  }
  const lastGroup = ARCHETYPE_FOCUS_GROUP[last];
  const lastIndex = pool.indexOf(last);
  if (lastIndex !== -1) {
    const candidate = pool[(lastIndex + 1) % pool.length];
    if (
      candidate !== undefined &&
      candidate !== last &&
      ARCHETYPE_FOCUS_GROUP[candidate] !== lastGroup
    ) {
      return candidate;
    }
  }

  let best = firstPool;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of pool) {
    if (candidate === last) {
      continue;
    }
    const recency = recentArchetypes.lastIndexOf(candidate);
    const groupPenalty = ARCHETYPE_FOCUS_GROUP[candidate] === lastGroup ? 1000 : 0;
    const score = recency + groupPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

export function pickFromTopWindow<T>(
  candidates: ReadonlyArray<T>,
  seed: number,
  windowSize = 8,
): ReadonlyArray<T> {
  if (candidates.length <= 1) {
    return candidates;
  }
  const topCount = Math.min(candidates.length, Math.max(2, windowSize));
  const top = candidates.slice(0, topCount);
  const rest = candidates.slice(topCount);
  const offset = Math.abs(Math.floor(seed)) % top.length;
  return [...top.slice(offset), ...top.slice(0, offset), ...rest];
}

const DEFAULT_SIDES_BY_MODE: Readonly<globalThis.Record<SideMode, PlanItemSides>> = {
  both: 'both',
  alternating: 'alternating',
  one_then_other: 'each',
  either: 'each',
};

export function defaultSidesFor(exercise: SanitizedExercise): PlanItemSides {
  return DEFAULT_SIDES_BY_MODE[exercise.sideMode];
}

export function resolveItemSides(item: PlanItem, exercise: SanitizedExercise): PlanItemSides {
  return item.sides ?? defaultSidesFor(exercise);
}

export function resolveItemEquipmentOption(
  item: PlanItem,
  exercise: SanitizedExercise,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
): ReadonlyArray<EquipmentRequirement> {
  if (exercise.equipment.length === 0) {
    return [];
  }
  if (item.equipmentOptionIndex !== undefined && item.equipmentOptionIndex !== null) {
    return exercise.equipment[item.equipmentOptionIndex] ?? [];
  }
  const matched = LibraryFilter.matchEquipmentOption(exercise, equipment, library.countsAs);
  if (matched === undefined || matched === null) {
    return [];
  }
  return exercise.equipment[matched] ?? [];
}

function distancePace(
  exercise: SanitizedExercise,
  option: ReadonlyArray<EquipmentRequirement>,
  library: SanitizedLibrary,
): number {
  const table = library.blockRules.distanceSPerM;
  const byId = table.byId[exercise.id];
  if (byId !== undefined) {
    return byId;
  }
  for (const req of option) {
    const byItem = table.byItem[req.item];
    if (byItem !== undefined) {
      return byItem;
    }
  }
  const firstPattern = exercise.patterns[0];
  if (firstPattern !== undefined) {
    const byPat = table.byPattern[firstPattern];
    if (byPat !== undefined) {
      return byPat;
    }
  }
  return table.defaultPace;
}

function caloriePace(
  option: ReadonlyArray<EquipmentRequirement>,
  library: SanitizedLibrary,
): number {
  const table = library.blockRules.calorieS;
  for (const req of option) {
    const byItem = table.byItem[req.item];
    if (byItem !== undefined) {
      return byItem;
    }
  }
  return table.defaultPace;
}

export function estimateItemSeconds(
  item: PlanItem,
  exercise: SanitizedExercise,
  option: ReadonlyArray<EquipmentRequirement>,
  library: SanitizedLibrary,
  overrideReps?: number,
  overrideWorkS?: number,
): number {
  const sides = resolveItemSides(item, exercise);
  if (overrideWorkS !== undefined) {
    return overrideWorkS;
  }
  const mode: DoseMode = overrideReps === undefined ? item.mode : 'reps';
  return Match.value(mode).pipe(
    Match.when('reps', () => {
      const reps = overrideReps ?? item.reps ?? exercise.typical.reps?.[0] ?? 10;
      const repS = exercise.repS ?? 3;
      return reps * repS * (sides === 'both' ? 1 : 2);
    }),
    Match.when('hold', () => {
      const holdS = item.holdS ?? exercise.typical.holdS?.[0] ?? 30;
      return holdS * (sides === 'both' ? 1 : 2);
    }),
    Match.when('work_time', () => {
      const workS = item.workS ?? exercise.typical.workS?.[0] ?? 40;
      return workS * (sides === 'each' ? 2 : 1);
    }),
    Match.when('distance', () => {
      const distanceM = item.distanceM ?? exercise.typical.distanceM?.[0] ?? 100;
      return distanceM * distancePace(exercise, option, library);
    }),
    Match.when('calories', () => {
      const calories = item.calories ?? exercise.typical.calories?.[0] ?? 15;
      return calories * caloriePace(option, library);
    }),
    Match.exhaustive,
  );
}

function setupSecondsForEntries(
  entries: ReadonlyArray<{
    readonly exercise: SanitizedExercise;
    readonly option: ReadonlyArray<EquipmentRequirement>;
  }>,
): number {
  const groups = new Map<string, number>();
  for (const { exercise, option } of entries) {
    if (option.length === 0) {
      continue;
    }
    const key = option
      .toSorted((a, b) => a.item.localeCompare(b.item))
      .map((req) => `${req.item}:${req.count}`)
      .join('|');
    const prev = groups.get(key) ?? 0;
    if (exercise.setupS > prev) {
      groups.set(key, exercise.setupS);
    }
  }
  let total = 0;
  for (const seconds of groups.values()) {
    total += seconds;
  }
  return total;
}

export function estimateBlockSeconds(
  block: PlanBlock,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
): number {
  const { changeS } = library.blockRules;
  if (block.kind === 'ride') {
    const bike = library.byId.get(block.exerciseId);
    const setup = bike === undefined ? 10 : bike.setupS;
    const segSum = block.segments.reduce((acc, seg) => acc + seg.seconds, 0);
    return Math.round(segSum + setup);
  }

  const resolvedEntries: {
    readonly item: PlanItem;
    readonly exercise: SanitizedExercise;
    readonly option: ReadonlyArray<EquipmentRequirement>;
  }[] = [];

  for (const item of block.items) {
    const ex = library.byId.get(item.exerciseId);
    if (ex === undefined) {
      continue;
    }
    resolvedEntries.push({
      item,
      exercise: ex,
      option: resolveItemEquipmentOption(item, ex, equipment, library),
    });
  }

  if (resolvedEntries.length === 0) {
    return 0;
  }

  const setup = setupSecondsForEntries(resolvedEntries);
  const n = resolvedEntries.length;

  return Match.value(block).pipe(
    Match.discriminatorsExhaustive('kind')({
      flow: () => {
        let work = 0;
        let transitionsS = 0;
        for (let i = 0; i < n; i++) {
          const entry = resolvedEntries[i];
          if (entry === undefined) {
            continue;
          }
          work += estimateItemSeconds(entry.item, entry.exercise, entry.option, library);
          if (i > 0) {
            const prev = resolvedEntries[i - 1];
            if (prev !== undefined) {
              const tr = library.transitions[prev.exercise.endPosition]?.[entry.exercise.position];
              transitionsS += tr?.seconds ?? 4;
            }
          }
        }
        return Math.round(work + transitionsS + setup);
      },
      warm_up: (wu) => {
        const rounds = wu.rounds ?? 1;
        const perRound = resolvedEntries.reduce(
          (acc, entry) =>
            acc + estimateItemSeconds(entry.item, entry.exercise, entry.option, library),
          0,
        );
        const roundS = perRound + Math.max(0, n - 1) * changeS;
        return Math.round(rounds * roundS + Math.max(0, rounds - 1) * changeS + setup);
      },
      hold_sequence: () => {
        const perRound = resolvedEntries.reduce(
          (acc, entry) =>
            acc + estimateItemSeconds(entry.item, entry.exercise, entry.option, library),
          0,
        );
        return Math.round(perRound + Math.max(0, n - 1) * changeS + setup);
      },
      cool_down: () => {
        const perRound = resolvedEntries.reduce(
          (acc, entry) =>
            acc + estimateItemSeconds(entry.item, entry.exercise, entry.option, library),
          0,
        );
        return Math.round(perRound + Math.max(0, n - 1) * changeS + setup);
      },
      circuit: (circ) => {
        const perRound = resolvedEntries.reduce(
          (acc, entry) =>
            acc + estimateItemSeconds(entry.item, entry.exercise, entry.option, library),
          0,
        );
        const itemGap = Math.max(circ.restBetweenItemsS, changeS);
        const roundGap = Math.max(circ.restBetweenRoundsS, changeS);
        const roundS = perRound + Math.max(0, n - 1) * itemGap;
        return Math.round(circ.rounds * roundS + Math.max(0, circ.rounds - 1) * roundGap + setup);
      },
      strength_sets: (str) => {
        const perSet = resolvedEntries.reduce(
          (acc, entry) =>
            acc + estimateItemSeconds(entry.item, entry.exercise, entry.option, library),
          0,
        );
        const roundGap = Math.max(str.restS, changeS);
        const setS = perSet + Math.max(0, n - 1) * changeS;
        return Math.round(str.sets * setS + Math.max(0, str.sets - 1) * roundGap + setup);
      },
      conditioning: (cond) =>
        Match.value(cond.format).pipe(
          Match.when('amrap', () => Math.round(cond.durationS ?? 600)),
          Match.when('emom', () => Math.round(cond.durationS ?? 600)),
          Match.when('intervals', () => {
            const workS = cond.workS ?? 30;
            const restS = cond.restS ?? 15;
            const rounds = cond.rounds ?? 3;
            return Math.round(rounds * n * (workS + restS));
          }),
          Match.when('for_time', () => {
            const scheme = cond.repScheme;
            const rounds = scheme === undefined ? (cond.rounds ?? 3) : scheme.length;
            let total = setup;
            for (let r = 0; r < rounds; r++) {
              const overrideReps = scheme?.[r];
              for (const entry of resolvedEntries) {
                total += estimateItemSeconds(
                  entry.item,
                  entry.exercise,
                  entry.option,
                  library,
                  overrideReps,
                );
              }
              total += Math.max(0, n - 1) * changeS;
            }
            total += Math.max(0, rounds - 1) * changeS;
            return Math.round(cond.timeCapS === undefined ? total : Math.min(total, cond.timeCapS));
          }),
          Match.exhaustive,
        ),
    }),
  );
}

export function estimateSessionSeconds(
  blocks: ReadonlyArray<PlanBlock>,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
): number {
  let total = 0;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block === undefined) {
      continue;
    }
    total += estimateBlockSeconds(block, library, equipment);
    if (i < blocks.length - 1 && block.restAfterS !== undefined) {
      total += block.restAfterS;
    }
  }
  return Math.round(total);
}

export function buildTimedItem(
  exercise: SanitizedExercise,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
  desiredTotalSeconds: number,
  allowedModes: ReadonlyArray<DoseMode>,
): PlanItem {
  const optIdx = LibraryFilter.matchEquipmentOption(exercise, equipment, library.countsAs) ?? null;
  const sides = defaultSidesFor(exercise);

  const pickMode = (): DoseMode => {
    if (
      (exercise.kind === 'stretch' || exercise.kind === 'yoga_pose') &&
      allowedModes.includes('hold') &&
      exercise.doseModes.includes('hold')
    ) {
      return 'hold';
    }
    if (allowedModes.includes('work_time') && exercise.doseModes.includes('work_time')) {
      return 'work_time';
    }
    if (allowedModes.includes('hold') && exercise.doseModes.includes('hold')) {
      return 'hold';
    }
    if (allowedModes.includes('reps') && exercise.doseModes.includes('reps')) {
      return 'reps';
    }
    return allowedModes[0] ?? exercise.defaultMode;
  };

  const mode = pickMode();
  if (mode === 'hold') {
    const perSide = sides === 'both' ? desiredTotalSeconds : Math.round(desiredTotalSeconds / 2);
    const holdS = clampNumber(Math.round(perSide / 5) * 5, 15, 60);
    return { exerciseId: exercise.id, mode: 'hold', holdS, sides, equipmentOptionIndex: optIdx };
  }
  if (mode === 'work_time') {
    const perSide = sides === 'each' ? Math.round(desiredTotalSeconds / 2) : desiredTotalSeconds;
    const workS = clampNumber(Math.round(perSide / 5) * 5, 20, 60);
    return {
      exerciseId: exercise.id,
      mode: 'work_time',
      workS,
      sides,
      equipmentOptionIndex: optIdx,
    };
  }

  const repS = Math.max(2, exercise.repS ?? 3);
  const divisor = sides === 'both' ? repS : repS * 2;
  const rawReps = Math.round(desiredTotalSeconds / divisor);
  const low = exercise.typical.reps?.[0] ?? 6;
  const high = exercise.typical.reps?.[1] ?? 15;
  const reps = clampNumber(rawReps, Math.min(low, 6), Math.max(high, 15));
  return { exerciseId: exercise.id, mode: 'reps', reps, sides, equipmentOptionIndex: optIdx };
}

export function buildStrengthItem(
  exercise: SanitizedExercise,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
  targetReps?: number,
): PlanItem {
  const optIdx = LibraryFilter.matchEquipmentOption(exercise, equipment, library.countsAs) ?? null;
  const sides = defaultSidesFor(exercise);

  if (exercise.doseModes.includes('reps')) {
    const low = exercise.typical.reps?.[0] ?? 8;
    const high = exercise.typical.reps?.[1] ?? 12;
    const base = targetReps ?? Math.round((low + high) / 2);
    const reps = clampNumber(base, 5, 16);
    return { exerciseId: exercise.id, mode: 'reps', reps, sides, equipmentOptionIndex: optIdx };
  }

  const holdS = clampNumber(exercise.typical.holdS?.[0] ?? 30, 20, 60);
  return { exerciseId: exercise.id, mode: 'hold', holdS, sides, equipmentOptionIndex: optIdx };
}
