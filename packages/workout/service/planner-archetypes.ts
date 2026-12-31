import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerBlocks from '@repo/workout/service/planner-blocks';
import type { SessionConstraints } from '@repo/workout/service/planner-blocks';
import * as PlannerRide from '@repo/workout/service/planner-ride';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import type { HeartRateZoneBand } from '@repo/workout/types/heart-rate';
import { PlanningError } from '@repo/workout/types/planning-error';
import type {
  CircuitBlock,
  ConditioningBlock,
  ExerciseFit,
  HouseholdEquipment,
  PlanBlock,
  PlanItem,
  Region,
  RideClassStyle,
  SanitizedExercise,
  StrengthSetsBlock,
} from '@repo/workout/types/workout';
import { Effect } from 'effect';

export type ArchetypeBuildResult = {
  readonly blocks: PlanBlock[];
  readonly title: string;
  readonly focusAreas: string[];
};

export type AnchorPicker = (
  fit: ExerciseFit,
  region: Region | ReadonlyArray<Region>,
  patterns: ReadonlyArray<string>,
  fallbackPatterns: ReadonlyArray<string>,
  salt: number,
) => SanitizedExercise | undefined;

export type ArchetypeContext = {
  readonly library: SanitizedLibrary;
  readonly equipment: HouseholdEquipment;
  readonly usedIds: Set<string>;
  readonly recentExcluded: Set<string>;
  readonly seed: number;
  readonly targetMinutes: number;
  readonly targetSeconds: number;
  readonly constraints: SessionConstraints;
  readonly pickAnchor: AnchorPicker;
  readonly rng: () => number;
  readonly rideStyle?: RideClassStyle;
  readonly hrZones?: ReadonlyArray<HeartRateZoneBand>;
};

function isDeloadIntensity(constraints: SessionConstraints): boolean {
  return constraints.maxIntensity !== undefined && constraints.maxIntensity <= 2;
}

function queryCircuitPool(
  ctx: ArchetypeContext,
  regions: ReadonlyArray<Region>,
): ReadonlyArray<SanitizedExercise> {
  const excludeForCircuit = new Set<string>([...ctx.usedIds, ...ctx.recentExcluded]);
  const primary = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
    fits: 'circuit',
    region: regions,
    maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
    animatedOnly: true,
    excludeIds: excludeForCircuit,
    ...ctx.constraints,
  });
  if (primary.length >= 8) {
    return primary;
  }
  return LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
    fits: 'circuit',
    region: regions,
    maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
    excludeIds: ctx.usedIds,
    ...ctx.constraints,
  });
}

function makeWarmUp(
  ctx: ArchetypeContext,
  archetype: 'flow_mobility' | 'lower_strength' | 'upper_push_pull' | 'posterior_conditioning',
  seconds: number,
) {
  return PlannerBlocks.buildStretchWarmUp(
    archetype,
    ctx.library,
    ctx.equipment,
    ctx.usedIds,
    ctx.seed,
    seconds,
    ctx.constraints,
  );
}

function makeCoolDown(
  ctx: ArchetypeContext,
  archetype:
    | 'peloton_ride'
    | 'flow_mobility'
    | 'lower_strength'
    | 'upper_push_pull'
    | 'posterior_conditioning',
  seconds: number,
) {
  return PlannerBlocks.buildMatchedCoolDown(
    archetype,
    ctx.library,
    ctx.equipment,
    ctx.usedIds,
    ctx.seed,
    seconds,
    ctx.constraints,
  );
}

export function buildPelotonArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const styles: ReadonlyArray<RideClassStyle> = [
      'zone2_base',
      'vo2_4x4',
      'intervals',
      'climbs',
      'endurance',
      'hills_and_sprints',
      'recovery',
    ];
    const rideStyle =
      ctx.rideStyle ??
      styles[Math.floor(ctx.rng() * styles.length) % styles.length] ??
      'zone2_base';
    const coolDownTargetS = PlannerTiming.clampNumber(
      Math.round(ctx.targetSeconds * 0.16),
      180,
      240,
    );
    const rideTargetS = Math.max(360, ctx.targetSeconds - coolDownTargetS - 20);
    const rideBlock = yield* PlannerRide.buildRideBlock(
      ctx.library,
      ctx.equipment,
      rideStyle,
      rideTargetS,
      ctx.constraints,
      ctx.hrZones,
    );
    const coolDown = makeCoolDown(ctx, 'peloton_ride', coolDownTargetS);
    return {
      blocks: [rideBlock, coolDown],
      title: `${rideBlock.title} & Off-Bike Stretch`,
      focusAreas: ['quads', 'glutes', 'hamstrings', 'calves'],
    };
  });
}

export function buildFlowArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const warmUpS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.18), 180, 270);
    const coolDownS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.16), 180, 240);
    const flowTargetS = Math.max(300, ctx.targetSeconds - warmUpS - coolDownS - 40);
    const warmUp = makeWarmUp(ctx, 'flow_mobility', warmUpS);
    const flowBlock = yield* PlannerBlocks.buildNaturalFlowBlock(
      ctx.library,
      ctx.equipment,
      ctx.usedIds,
      ctx.recentExcluded,
      ctx.seed,
      flowTargetS,
      ctx.constraints,
    );
    const coolDown = makeCoolDown(ctx, 'flow_mobility', coolDownS);
    return {
      blocks: [warmUp, flowBlock, coolDown],
      title: 'Cohesive Mat Flow & Mobility',
      focusAreas: ['hips', 'spine', 'shoulders', 'core'],
    };
  });
}

export function buildLowerStrengthArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const warmUpS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.17), 180, 260);
    const coolDownS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.14), 180, 240);
    const mainBudget = Math.max(420, ctx.targetSeconds - warmUpS - coolDownS - 80);

    const warmUp = makeWarmUp(ctx, 'lower_strength', warmUpS);
    const preferSquat = ctx.seed % 2 === 1;
    const anchor = ctx.pickAnchor(
      'strength_sets',
      'lower',
      preferSquat ? ['squat'] : ['hinge'],
      ['squat', 'hinge', 'lunge'],
      3,
    );
    if (anchor === undefined) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'lower_strength',
          message: 'No lower-body strength anchor exercise available under current constraints.',
        }),
      );
    }
    ctx.usedIds.add(anchor.id);

    const deload = isDeloadIntensity(ctx.constraints);
    const baseSets = ctx.targetMinutes >= 28 ? 4 : 3;
    const strengthBlock: StrengthSetsBlock = {
      id: 'main-strength',
      kind: 'strength_sets',
      title: preferSquat ? 'Lower Squat Strength Anchor' : 'Lower Hinge Strength Anchor',
      sets: deload ? Math.max(2, baseSets - 1) : baseSets,
      restS: deload ? 75 : 60,
      items: [PlannerTiming.buildStrengthItem(anchor, ctx.equipment, ctx.library, 10)],
      restAfterS: 45,
    };
    const circuitBudget = Math.max(
      260,
      mainBudget - PlannerTiming.estimateBlockSeconds(strengthBlock, ctx.library, ctx.equipment),
    );
    const circuitPool = queryCircuitPool(ctx, ['lower', 'core']);

    const rounds = deload || circuitBudget < 600 ? 2 : 3;
    const perItemS = PlannerTiming.clampNumber(
      Math.round((circuitBudget - (rounds - 1) * 60 - rounds * 45) / (rounds * 4)),
      28,
      48,
    );
    const circuitItems = PlannerBlocks.selectNonConflictingCircuitItems(
      circuitPool,
      ctx.equipment,
      ctx.library,
      ctx.usedIds,
      4,
      ctx.seed + 5,
      perItemS,
    );
    if (circuitItems.length < 3) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'lower_strength',
          message: 'Unable to build a 3+ item non-conflicting lower circuit.',
        }),
      );
    }

    const circuitBlock: CircuitBlock = {
      id: 'main-circuit',
      kind: 'circuit',
      title: 'Lower & Core Accessory Circuit',
      rounds,
      restBetweenItemsS: 15,
      restBetweenRoundsS: 60,
      items: circuitItems,
      restAfterS: 30,
    };
    const coolDown = makeCoolDown(ctx, 'lower_strength', coolDownS);
    return {
      blocks: [warmUp, strengthBlock, circuitBlock, coolDown],
      title: 'Lower Body Strength & Accessory Circuit',
      focusAreas: ['quads', 'glutes', 'hamstrings', 'hips', 'core'],
    };
  });
}

export function buildUpperPushPullArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const warmUpS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.17), 180, 260);
    const coolDownS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.14), 180, 240);
    const mainBudget = Math.max(420, ctx.targetSeconds - warmUpS - coolDownS - 80);

    const warmUp = makeWarmUp(ctx, 'upper_push_pull', warmUpS);
    const pushAnchor = ctx.pickAnchor(
      'strength_sets',
      'upper',
      ['push_horizontal'],
      ['push_horizontal', 'push_vertical'],
      3,
    );
    if (pushAnchor !== undefined) {
      ctx.usedIds.add(pushAnchor.id);
    }
    const pullAnchor = ctx.pickAnchor(
      'strength_sets',
      'upper',
      ['pull_horizontal'],
      ['pull_horizontal', 'pull_vertical', 'isolation_upper'],
      9,
    );
    if (pullAnchor !== undefined) {
      ctx.usedIds.add(pullAnchor.id);
    }

    const anchorItems: PlanItem[] = [];
    if (pushAnchor !== undefined) {
      anchorItems.push(PlannerTiming.buildStrengthItem(pushAnchor, ctx.equipment, ctx.library, 10));
    }
    if (pullAnchor !== undefined) {
      anchorItems.push(PlannerTiming.buildStrengthItem(pullAnchor, ctx.equipment, ctx.library, 10));
    }
    if (anchorItems.length === 0) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'upper_push_pull',
          message: 'No upper push/pull strength exercises available under current constraints.',
        }),
      );
    }

    const deload = isDeloadIntensity(ctx.constraints);
    const baseSets = ctx.targetMinutes >= 28 ? 3 : 2;
    const strengthBlock: StrengthSetsBlock = {
      id: 'main-strength',
      kind: 'strength_sets',
      title: 'Upper Push / Pull Superset',
      sets: deload ? Math.max(2, baseSets - 1) : baseSets,
      restS: deload ? 75 : 60,
      items: anchorItems,
      restAfterS: 45,
    };
    const circuitBudget = Math.max(
      260,
      mainBudget - PlannerTiming.estimateBlockSeconds(strengthBlock, ctx.library, ctx.equipment),
    );
    const circuitPool = queryCircuitPool(ctx, ['upper', 'core']);

    const rounds = deload || circuitBudget < 540 ? 2 : 3;
    const perItemS = PlannerTiming.clampNumber(
      Math.round((circuitBudget - (rounds - 1) * 60 - rounds * 45) / (rounds * 4)),
      25,
      45,
    );
    const circuitItems = PlannerBlocks.selectNonConflictingCircuitItems(
      circuitPool,
      ctx.equipment,
      ctx.library,
      ctx.usedIds,
      4,
      ctx.seed + 11,
      perItemS,
    );
    if (circuitItems.length < 3) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'upper_push_pull',
          message: 'Unable to build a 3+ item non-conflicting upper circuit.',
        }),
      );
    }

    const circuitBlock: CircuitBlock = {
      id: 'main-circuit',
      kind: 'circuit',
      title: 'Upper & Core Conditioning Circuit',
      rounds,
      restBetweenItemsS: 15,
      restBetweenRoundsS: 60,
      items: circuitItems,
      restAfterS: 30,
    };
    const coolDown = makeCoolDown(ctx, 'upper_push_pull', coolDownS);
    return {
      blocks: [warmUp, strengthBlock, circuitBlock, coolDown],
      title: 'Upper Push / Pull Strength & Circuit',
      focusAreas: ['chest', 'upper_back', 'shoulders', 'lats', 'core'],
    };
  });
}

export function buildPosteriorArchetype(
  ctx: ArchetypeContext,
): Effect.Effect<ArchetypeBuildResult, PlanningError> {
  return Effect.gen(function* () {
    const warmUpS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.17), 180, 260);
    const coolDownS = PlannerTiming.clampNumber(Math.round(ctx.targetSeconds * 0.14), 180, 240);
    const mainBudget = Math.max(420, ctx.targetSeconds - warmUpS - coolDownS - 80);

    const warmUp = makeWarmUp(ctx, 'posterior_conditioning', warmUpS);
    const hingeAnchor = ctx.pickAnchor(
      'strength_sets',
      ['lower', 'full'],
      ['hinge'],
      ['hinge', 'bridge'],
      4,
    );
    if (hingeAnchor === undefined) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'posterior_conditioning',
          message: 'No posterior hinge anchor available under current constraints.',
        }),
      );
    }
    ctx.usedIds.add(hingeAnchor.id);

    const deload = isDeloadIntensity(ctx.constraints);
    const strengthBlock: StrengthSetsBlock = {
      id: 'main-posterior-strength',
      kind: 'strength_sets',
      title: 'Posterior Chain Hinge Anchor',
      sets: deload ? 2 : 3,
      restS: deload ? 75 : 60,
      items: [PlannerTiming.buildStrengthItem(hingeAnchor, ctx.equipment, ctx.library, 10)],
      restAfterS: 45,
    };
    const condBudget = Math.max(
      300,
      mainBudget - PlannerTiming.estimateBlockSeconds(strengthBlock, ctx.library, ctx.equipment),
    );
    const excludeForCond = new Set<string>([...ctx.usedIds, ...ctx.recentExcluded]);
    let condPool = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
      fits: 'conditioning',
      areas: ['glutes', 'hamstrings', 'lower_back', 'upper_back', 'core'],
      maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
      animatedOnly: true,
      excludeIds: excludeForCond,
      ...ctx.constraints,
    }).filter((e) => e.doseModes.includes('work_time') || e.doseModes.includes('reps'));
    if (condPool.length < 6) {
      condPool = LibraryFilter.filterAvailableExercises(ctx.library, ctx.equipment, {
        fits: 'conditioning',
        maxSetupS: ctx.library.blockRules.circuitMaxSetupS,
        excludeIds: ctx.usedIds,
        ...ctx.constraints,
      }).filter((e) => e.doseModes.includes('work_time') || e.doseModes.includes('reps'));
    }

    const condItems = PlannerBlocks.selectNonConflictingCircuitItems(
      condPool,
      ctx.equipment,
      ctx.library,
      ctx.usedIds,
      4,
      ctx.seed + 13,
      40,
    ).map((item): PlanItem => ({
      exerciseId: item.exerciseId,
      mode: item.mode === 'reps' ? 'reps' : 'work_time',
      ...(item.sides === undefined ? {} : { sides: item.sides }),
      ...(item.equipmentOptionIndex === undefined
        ? {}
        : { equipmentOptionIndex: item.equipmentOptionIndex }),
    }));

    if (condItems.length < 2) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'posterior_conditioning',
          message: 'Not enough conditioning exercises available for posterior conditioning.',
        }),
      );
    }

    const workS = deload ? 30 : 40;
    const restS = deload ? 30 : 20;
    const rounds = PlannerTiming.clampNumber(
      Math.round(condBudget / (condItems.length * (workS + restS))),
      2,
      deload ? 2 : 5,
    );
    const conditioningBlock: ConditioningBlock = {
      id: 'main-conditioning',
      kind: 'conditioning',
      title: 'Posterior & Core Intervals',
      format: 'intervals',
      workS,
      restS,
      rounds,
      items: condItems,
      restAfterS: 30,
    };
    const coolDown = makeCoolDown(ctx, 'posterior_conditioning', coolDownS);
    return {
      blocks: [warmUp, strengthBlock, conditioningBlock, coolDown],
      title: 'Posterior Chain Strength & Conditioning',
      focusAreas: ['glutes', 'hamstrings', 'lower_back', 'core'],
    };
  });
}
