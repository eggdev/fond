import * as LibraryFilter from '@repo/workout/service/library-filter';
import type {
  ArchetypeBuildResult,
  ArchetypeContext,
} from '@repo/workout/service/planner-archetypes';
import * as PlannerBlocks from '@repo/workout/service/planner-blocks';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import { PlanningError } from '@repo/workout/types/planning-error';
import type {
  CircuitBlock,
  ExerciseFit,
  PlanItem,
  Region,
  SanitizedExercise,
  StrengthSetsBlock,
} from '@repo/workout/types/workout';
import { Effect } from 'effect';

function hasPilatesBoardAvailable(ctx: ArchetypeContext): boolean {
  return (
    LibraryFilter.effectiveEquipmentCount('pilates_board', ctx.equipment, ctx.library.countsAs) >= 1
  );
}

function queryPilatesPool(
  ctx: ArchetypeContext,
  fit: ExerciseFit,
  regions: ReadonlyArray<Region>,
  preferBoard: boolean,
): ReadonlyArray<SanitizedExercise> {
  const exclude = new Set<string>([...ctx.usedIds, ...ctx.recentExcluded]);
  const baseQuery = {
    fits: fit,
    region: regions,
    maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
    maxImpact: ctx.constraints.maxImpact ?? ('none' as const),
    animatedOnly: true,
    ...ctx.constraints,
  };
  if (preferBoard) {
    const boardFresh = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
      ...baseQuery,
      usesEquipment: ['pilates_board'],
      excludeIds: exclude,
    });
    if (boardFresh.length > 0) {
      return boardFresh;
    }
    const boardAll = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
      ...baseQuery,
      usesEquipment: ['pilates_board'],
      excludeIds: ctx.usedIds,
    });
    if (boardAll.length > 0) {
      return boardAll;
    }
  }
  const fresh = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
    ...baseQuery,
    excludeIds: exclude,
  });
  if (fresh.length >= 4) {
    return fresh;
  }
  return LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
    fits: fit,
    region: regions,
    maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
    excludeIds: ctx.usedIds,
    ...ctx.constraints,
  });
}

function pickDistinctFromPool(
  pool: ReadonlyArray<SanitizedExercise>,
  usedIds: Set<string>,
  seed: number,
  count: number,
): SanitizedExercise[] {
  const rotated = PlannerTiming.pickFromTopWindow(pool, seed, 8);
  const picked: SanitizedExercise[] = [];
  for (const ex of rotated) {
    if (usedIds.has(ex.id)) {
      continue;
    }
    picked.push(ex);
    usedIds.add(ex.id);
    if (picked.length >= count) {
      break;
    }
  }
  return picked;
}

function buildBalancedCircuitPool(
  ctx: ArchetypeContext,
  hasBoard: boolean,
): ReadonlyArray<SanitizedExercise> {
  const seen = new Set<string>();
  const combined: SanitizedExercise[] = [];
  const buckets: ReadonlyArray<ReadonlyArray<SanitizedExercise>> = [
    queryPilatesPool(ctx, 'circuit', ['lower'], hasBoard),
    queryPilatesPool(ctx, 'circuit', ['upper'], hasBoard),
    queryPilatesPool(ctx, 'circuit', ['core'], hasBoard),
    queryPilatesPool(ctx, 'circuit', ['lower', 'upper', 'core'], false),
  ];
  const maxLen = Math.max(...buckets.map((b) => b.length), 0);
  for (let i = 0; i < maxLen; i += 1) {
    for (const bucket of buckets) {
      const ex = bucket[i];
      if (ex !== undefined && !seen.has(ex.id)) {
        seen.add(ex.id);
        combined.push(ex);
      }
    }
  }
  return combined;
}

export function buildPilatesCoreArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const hasBoard = hasPilatesBoardAvailable(ctx);
    const warmUpS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.16), 180, 240);
    const coolDownS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.14), 180, 220);
    const mainBudget = Math.max(420, ctx.targetSeconds - warmUpS - coolDownS - 75);

    const warmUp = PlannerBlocks.buildStretchWarmUp(
      'pilates_core',
      ctx.library,
      ctx.equipment,
      ctx.usedIds,
      ctx.seed,
      warmUpS,
      ctx.constraints,
    );

    const corePool = queryPilatesPool(ctx, 'strength_sets', ['core'], hasBoard);
    const coreAnchors = pickDistinctFromPool(corePool, ctx.usedIds, ctx.seed + 3, 2);
    if (coreAnchors.length === 0) {
      const fallback = ctx.pickAnchor(
        'strength_sets',
        ['core', 'lower'],
        ['core_brace'],
        ['core_brace', 'bridge'],
        3,
      );
      if (fallback !== undefined) {
        ctx.usedIds.add(fallback.id);
        coreAnchors.push(fallback);
      }
    }
    if (coreAnchors.length === 0) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'pilates_core',
          message: 'No core control exercises available under current constraints.',
        }),
      );
    }

    const coreItems: PlanItem[] = coreAnchors.map((ex) =>
      PlannerTiming.buildStrengthItem(ex, ctx.equipment, ctx.library, 10),
    );
    const strengthBlock: StrengthSetsBlock = {
      id: 'main-pilates-core',
      kind: 'strength_sets',
      title: hasBoard ? 'Pilates Board Core & Control' : 'Core Stability & Control',
      sets: ctx.targetMinutes >= 28 ? 3 : 2,
      restS: 45,
      items: coreItems,
      restAfterS: 45,
    };

    const circuitBudget = Math.max(
      260,
      mainBudget - PlannerTiming.estimateBlockSeconds(strengthBlock, ctx.library, ctx.equipment),
    );
    const circuitPool = buildBalancedCircuitPool(ctx, hasBoard);
    const rounds = circuitBudget >= 560 ? 3 : 2;
    const perItemS = PlannerTiming.clampNumber(
      Math.round((circuitBudget - (rounds - 1) * 45 - rounds * 45) / (rounds * 4)),
      28,
      45,
    );
    const circuitItems = PlannerBlocks.selectNonConflictingCircuitItems(
      circuitPool,
      ctx.equipment,
      ctx.library,
      ctx.usedIds,
      4,
      ctx.seed + 7,
      perItemS,
    );
    if (circuitItems.length < 3) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'pilates_core',
          message: 'Unable to build a 3+ item Pilates board sculpt circuit.',
        }),
      );
    }

    const circuitBlock: CircuitBlock = {
      id: 'main-pilates-circuit',
      kind: 'circuit',
      title: hasBoard ? 'Full-Body Reformer Board Circuit' : 'Low-Impact Sculpt Circuit',
      rounds,
      restBetweenItemsS: 15,
      restBetweenRoundsS: 45,
      items: circuitItems,
      restAfterS: 30,
    };

    const coolDown = PlannerBlocks.buildMatchedCoolDown(
      'pilates_core',
      ctx.library,
      ctx.equipment,
      ctx.usedIds,
      ctx.seed,
      coolDownS,
      ctx.constraints,
    );

    return {
      blocks: [warmUp, strengthBlock, circuitBlock, coolDown],
      title: hasBoard
        ? 'Pilates Board Core & Full-Body Sculpt'
        : 'Core Control & Low-Impact Sculpt',
      focusAreas: ['core', 'glutes', 'hamstrings', 'shoulders', 'upper_back'],
    };
  });
}
