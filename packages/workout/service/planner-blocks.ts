import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import { PlanningError } from '@repo/workout/types/planning-error';
import type {
  BodyPosition,
  CoolDownBlock,
  EquipmentRequirement,
  FlowBlock,
  HouseholdEquipment,
  ImpactLevel,
  IntensityLevel,
  PlanItem,
  Region,
  SanitizedExercise,
  WarmUpBlock,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import { Effect } from 'effect';

export type SessionConstraints = {
  readonly avoidAreas?: ReadonlyArray<string>;
  readonly maxImpact?: ImpactLevel;
  readonly maxIntensity?: IntensityLevel;
};

const ARCHETYPE_WARMUP_AREAS: Readonly<globalThis.Record<WorkoutArchetype, ReadonlyArray<string>>> =
  {
    lower_strength: ['hips', 'glutes', 'hamstrings', 'quads', 'ankles', 'hip_flexors'],
    upper_push_pull: ['shoulders', 'upper_back', 'chest', 'spine', 'wrists'],
    flow_mobility: ['hips', 'spine', 'shoulders', 'hamstrings', 'core'],
    posterior_conditioning: ['hips', 'hamstrings', 'glutes', 'lower_back', 'spine'],
    peloton_ride: ['hips', 'quads', 'hamstrings', 'calves', 'glutes'],
    pilates_core: ['core', 'hips', 'spine', 'shoulders', 'hamstrings', 'glutes'],
  };

const ARCHETYPE_REGION_PREF: Readonly<globalThis.Record<WorkoutArchetype, ReadonlyArray<Region>>> =
  {
    lower_strength: ['lower', 'core'],
    upper_push_pull: ['upper', 'core'],
    flow_mobility: ['lower', 'core', 'upper', 'full'],
    posterior_conditioning: ['lower', 'core', 'full'],
    peloton_ride: ['lower'],
    pilates_core: ['core', 'lower', 'upper'],
  };

const POSITION_ARCS: ReadonlyArray<ReadonlyArray<BodyPosition>> = [
  ['standing', 'downward_dog', 'plank', 'all_fours', 'kneeling', 'seated', 'supine'],
  ['standing', 'deep_squat', 'kneeling', 'all_fours', 'downward_dog', 'plank', 'prone'],
  ['seated', 'all_fours', 'downward_dog', 'plank', 'kneeling', 'seated', 'supine'],
];

function capIntensityAtTwo(level: IntensityLevel | undefined): IntensityLevel {
  return level === 1 ? 1 : 2;
}

function equipmentKeyOf(option: ReadonlyArray<EquipmentRequirement>): string {
  if (option.length === 0) {
    return 'bodyweight';
  }
  return option
    .toSorted((a, b) => a.item.localeCompare(b.item))
    .map((req) => `${req.item}:${req.count}`)
    .join('+');
}

export function expandRecentExclusions(
  recentExerciseIds: ReadonlyArray<string>,
  library: SanitizedLibrary,
): Set<string> {
  const excluded = new Set<string>(recentExerciseIds);
  for (const id of recentExerciseIds) {
    const ex = library.byId.get(id);
    if (ex !== undefined) {
      for (const rel of ex.related) {
        excluded.add(rel);
      }
    }
  }
  return excluded;
}

function filterWithAnimatedFallback(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  query: Parameters<typeof LibraryFilter.filterAvailableExercises>[2],
): ReadonlyArray<SanitizedExercise> {
  const animated = LibraryFilter.filterAvailableExercises(library, equipment, {
    ...query,
    animatedOnly: true,
  });
  return animated.length >= 3
    ? animated
    : LibraryFilter.filterAvailableExercises(library, equipment, query);
}

export function buildStretchWarmUp(
  archetype: WorkoutArchetype,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  usedIds: Set<string>,
  seed: number,
  targetSeconds: number,
  constraints: SessionConstraints,
): WarmUpBlock {
  const targetAreas = ARCHETYPE_WARMUP_AREAS[archetype];
  const regions = ARCHETYPE_REGION_PREF[archetype];
  const maxIntensity = capIntensityAtTwo(constraints.maxIntensity);

  const baseFilter = {
    fits: 'warm_up' as const,
    kinds: ['stretch', 'mobility', 'yoga_pose'] as const,
    maxIntensity,
    maxImpact: 'none' as const,
    noEquipmentOnly: true,
    animatedOnly: true,
    ...(constraints.avoidAreas === undefined ? {} : { avoidAreas: constraints.avoidAreas }),
  };

  let candidates = LibraryFilter.filterAvailableExercises(library, equipment, {
    ...baseFilter,
    region: regions,
    areas: targetAreas,
    excludeIds: usedIds,
  });

  if (candidates.length < 5) {
    candidates = LibraryFilter.filterAvailableExercises(library, equipment, {
      ...baseFilter,
      areas: targetAreas,
      excludeIds: usedIds,
    });
  }
  if (candidates.length < 4) {
    candidates = filterWithAnimatedFallback(library, equipment, {
      fits: 'warm_up',
      maxImpact: 'none',
      maxIntensity,
      excludeIds: usedIds,
      ...(constraints.avoidAreas === undefined ? {} : { avoidAreas: constraints.avoidAreas }),
    });
  }

  const ordered = PlannerTiming.pickFromTopWindow(candidates, seed, 12);
  const count = PlannerTiming.clampNumber(Math.round(targetSeconds / 48), 4, 6);
  const perItemTarget = Math.round(targetSeconds / count);
  const items: PlanItem[] = [];

  for (const ex of ordered) {
    if (items.length >= count) {
      break;
    }
    if (usedIds.has(ex.id)) {
      continue;
    }
    usedIds.add(ex.id);
    items.push(
      PlannerTiming.buildTimedItem(ex, equipment, library, perItemTarget, [
        'work_time',
        'hold',
        'reps',
      ]),
    );
  }

  return {
    id: 'warmup',
    kind: 'warm_up',
    title: 'Matched Joint Mobility & Stretching Warm-Up',
    rounds: 1,
    items,
    restAfterS: 20,
  };
}

export function buildMatchedCoolDown(
  archetype: WorkoutArchetype,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  usedIds: Set<string>,
  seed: number,
  targetSeconds: number,
  constraints: { readonly avoidAreas?: ReadonlyArray<string> },
): CoolDownBlock {
  const targetAreas = ARCHETYPE_WARMUP_AREAS[archetype];
  const regions = ARCHETYPE_REGION_PREF[archetype];

  const baseFilter = {
    fits: 'cool_down' as const,
    kinds: ['stretch', 'mobility', 'yoga_pose', 'breath'] as const,
    maxImpact: 'none' as const,
    maxIntensity: 1 as const,
    noEquipmentOnly: true,
    animatedOnly: true,
    ...(constraints.avoidAreas === undefined ? {} : { avoidAreas: constraints.avoidAreas }),
  };

  let candidates = LibraryFilter.filterAvailableExercises(library, equipment, {
    ...baseFilter,
    region: regions,
    areas: targetAreas,
    excludeIds: usedIds,
  });

  if (candidates.length < 4) {
    candidates = LibraryFilter.filterAvailableExercises(library, equipment, {
      ...baseFilter,
      excludeIds: usedIds,
    });
  }
  if (candidates.length < 3) {
    candidates = filterWithAnimatedFallback(library, equipment, {
      fits: 'cool_down',
      maxImpact: 'none',
      excludeIds: usedIds,
      ...(constraints.avoidAreas === undefined ? {} : { avoidAreas: constraints.avoidAreas }),
    });
  }

  const ordered = PlannerTiming.pickFromTopWindow(candidates, seed + 7, 12);
  const count = PlannerTiming.clampNumber(Math.round(targetSeconds / 52), 3, 5);
  const perItemTarget = Math.round(targetSeconds / count);
  const items: PlanItem[] = [];

  for (const ex of ordered) {
    if (items.length >= count) {
      break;
    }
    if (usedIds.has(ex.id)) {
      continue;
    }
    usedIds.add(ex.id);
    items.push(
      PlannerTiming.buildTimedItem(ex, equipment, library, perItemTarget, [
        'hold',
        'work_time',
        'reps',
      ]),
    );
  }

  return {
    id: 'cooldown',
    kind: 'cool_down',
    title:
      archetype === 'peloton_ride' ? 'Off-Bike Stretch Cool-Down' : 'Targeted Stretch Cool-Down',
    items,
  };
}

export function selectNonConflictingCircuitItems(
  pool: ReadonlyArray<SanitizedExercise>,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
  usedIds: Set<string>,
  count: number,
  seed: number,
  perItemSeconds: number,
): ReadonlyArray<PlanItem> {
  const ordered = PlannerTiming.pickFromTopWindow(pool, seed, 14);
  const picked: {
    readonly exercise: SanitizedExercise;
    readonly optionKey: string;
    readonly optionItems: ReadonlyArray<string>;
  }[] = [];
  const circuitEquipItems = new Set<string>();

  const tryPick = (relaxPrimary: boolean, relaxSetupConflict: boolean) => {
    for (const ex of ordered) {
      if (picked.length >= count) {
        break;
      }
      if (usedIds.has(ex.id) || ex.setupS > library.blockRules.circuitMaxSetupS) {
        continue;
      }

      const optIdx = LibraryFilter.matchEquipmentOption(ex, equipment, library.countsAs);
      if (optIdx === undefined) {
        continue;
      }
      const option = optIdx === null ? [] : (ex.equipment[optIdx] ?? []);
      const optItems = option.map((req) => req.item);

      const projectedEquip = new Set(circuitEquipItems);
      for (const name of optItems) {
        projectedEquip.add(name);
      }
      if (projectedEquip.size > library.blockRules.circuitMaxEquipmentItems) {
        continue;
      }

      const optKey = equipmentKeyOf(option);
      const prev = picked.at(-1);
      if (prev !== undefined) {
        if (
          !relaxPrimary &&
          prev.exercise.targets.primary[0] !== undefined &&
          ex.targets.primary[0] === prev.exercise.targets.primary[0]
        ) {
          continue;
        }
        if (
          !relaxSetupConflict &&
          prev.optionKey !== 'bodyweight' &&
          optKey !== 'bodyweight' &&
          prev.optionKey !== optKey
        ) {
          continue;
        }
      }

      picked.push({ exercise: ex, optionKey: optKey, optionItems: optItems });
      usedIds.add(ex.id);
      for (const name of optItems) {
        circuitEquipItems.add(name);
      }
    }
  };

  tryPick(false, false);
  if (picked.length < count) {
    tryPick(false, true);
  }
  if (picked.length < count) {
    tryPick(true, true);
  }

  return picked.map(({ exercise }) =>
    PlannerTiming.buildTimedItem(exercise, equipment, library, perItemSeconds, [
      'reps',
      'work_time',
      'hold',
    ]),
  );
}

function isNaturalHop(library: SanitizedLibrary, from: BodyPosition, to: BodyPosition): boolean {
  return from === to || library.transitions[from]?.[to]?.natural === true;
}

function assembleFlowExercises(
  fallbackFlow: ReadonlyArray<SanitizedExercise>,
  library: SanitizedLibrary,
  usedIds: Set<string>,
  recentExcluded: Set<string>,
  seed: number,
  desiredCount: number,
): SanitizedExercise[] {
  const byPosition = new Map<BodyPosition, SanitizedExercise[]>();
  for (const ex of fallbackFlow) {
    const list = byPosition.get(ex.position) ?? [];
    list.push(ex);
    byPosition.set(ex.position, list);
  }

  const arc =
    POSITION_ARCS[Math.abs(Math.floor(seed)) % POSITION_ARCS.length] ?? POSITION_ARCS[0] ?? [];
  const chosen: SanitizedExercise[] = [];
  const localUsed = new Set<string>(usedIds);

  const pickForPosition = (pos: BodyPosition, clusterSize: number) => {
    const pool = byPosition.get(pos) ?? [];
    if (pool.length === 0) {
      return;
    }
    const staying = pool.filter((e) => e.endPosition === pos);
    const others = pool.filter((e) => e.endPosition !== pos);
    const freshStaying = staying.filter((e) => !recentExcluded.has(e.id));
    const ordered = [
      ...PlannerTiming.pickFromTopWindow(freshStaying, seed + chosen.length, 10),
      ...PlannerTiming.pickFromTopWindow(staying, seed + chosen.length, 10),
      ...PlannerTiming.pickFromTopWindow(others, seed + chosen.length, 6),
    ];

    let addedInPos = 0;
    for (const ex of ordered) {
      if (chosen.length >= desiredCount || addedInPos >= clusterSize) {
        break;
      }
      const prev = chosen.at(-1);
      if (
        localUsed.has(ex.id) ||
        (prev !== undefined && !isNaturalHop(library, prev.endPosition, ex.position))
      ) {
        continue;
      }
      chosen.push(ex);
      localUsed.add(ex.id);
      addedInPos++;
    }
  };

  for (const pos of arc) {
    if (chosen.length >= desiredCount) {
      break;
    }
    const prev = chosen.at(-1);
    if (prev !== undefined && !isNaturalHop(library, prev.endPosition, pos)) {
      continue;
    }
    pickForPosition(pos, 2);
  }

  if (chosen.length < Math.max(6, desiredCount - 2)) {
    for (const ex of PlannerTiming.pickFromTopWindow(fallbackFlow, seed + 19, 20)) {
      if (chosen.length >= desiredCount) {
        break;
      }
      const prev = chosen.at(-1);
      if (
        localUsed.has(ex.id) ||
        (prev !== undefined && !isNaturalHop(library, prev.endPosition, ex.position))
      ) {
        continue;
      }
      chosen.push(ex);
      localUsed.add(ex.id);
    }
  }
  return chosen;
}

export function buildNaturalFlowBlock(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  usedIds: Set<string>,
  recentExcluded: Set<string>,
  seed: number,
  targetSeconds: number,
  constraints: SessionConstraints,
): Effect.Effect<FlowBlock, PlanningError> {
  return Effect.gen(function* () {
    const baseQuery = {
      fits: 'flow' as const,
      noEquipmentOnly: true,
      maxImpact: constraints.maxImpact ?? ('none' as const),
      ...(constraints.maxIntensity === undefined ? {} : { maxIntensity: constraints.maxIntensity }),
      ...(constraints.avoidAreas === undefined ? {} : { avoidAreas: constraints.avoidAreas }),
    };

    const allFlow = LibraryFilter.filterAvailableExercises(library, equipment, {
      ...baseQuery,
      animatedOnly: true,
    });
    const fallbackFlow =
      allFlow.length >= 12
        ? allFlow
        : LibraryFilter.filterAvailableExercises(library, equipment, baseQuery);

    if (fallbackFlow.length < 6) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'flow_mobility',
          message: 'Not enough bodyweight flow exercises available under current constraints.',
        }),
      );
    }

    const desiredCount = PlannerTiming.clampNumber(Math.round(targetSeconds / 48), 8, 16);
    const perMoveS = PlannerTiming.clampNumber(Math.round(targetSeconds / desiredCount), 35, 55);
    const chosen = assembleFlowExercises(
      fallbackFlow,
      library,
      usedIds,
      recentExcluded,
      seed,
      desiredCount,
    );

    if (chosen.length < 6) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'flow_mobility',
          message: `Only found ${chosen.length} naturally-chained flow moves (minimum 6).`,
        }),
      );
    }

    for (const ex of chosen) {
      usedIds.add(ex.id);
    }

    return {
      id: 'main-flow',
      kind: 'flow',
      title: 'Mat Mobility & Strength Flow',
      items: chosen.map((ex) =>
        PlannerTiming.buildTimedItem(ex, equipment, library, perMoveS, [
          'work_time',
          'hold',
          'reps',
        ]),
      ),
      restAfterS: 20,
    };
  });
}
