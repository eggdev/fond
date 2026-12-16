import * as AdjustParse from '@repo/workout/service/adjust-parse';
import type { AdjustedSessionResult, ExerciseSwap } from '@repo/workout/service/adjust-parse';
import * as AdjustShorten from '@repo/workout/service/adjust-shorten';
import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import * as PlannerValidate from '@repo/workout/service/planner-validate';
import { AdjustmentError } from '@repo/workout/types/adjustment-error';
import type {
  CircuitBlock,
  ConditioningBlock,
  ConstraintAdjustment,
  CoolDownBlock,
  FlowBlock,
  HoldSequenceBlock,
  HouseholdEquipment,
  PlanBlock,
  PlanItem,
  RideBlock,
  SessionPlan,
  StrengthSetsBlock,
  WarmUpBlock,
} from '@repo/workout/types/workout';
import { Effect } from 'effect';

type ItemPlanBlock = Exclude<PlanBlock, RideBlock>;

function repairFlowChain(
  block: FlowBlock,
  newItems: ReadonlyArray<PlanItem>,
  library: SanitizedLibrary,
  swaps: ExerciseSwap[],
): FlowBlock {
  const firstItem = newItems[0];
  if (firstItem === undefined) {
    return { ...block, items: [] };
  }
  const chained: PlanItem[] = [firstItem];
  for (let i = 1; i < newItems.length; i++) {
    const prevChained = chained.at(-1);
    const currItem = newItems[i];
    if (prevChained === undefined || currItem === undefined) {
      continue;
    }
    const prevEx = library.byId.get(prevChained.exerciseId);
    const currEx = library.byId.get(currItem.exerciseId);
    if (
      prevEx !== undefined &&
      currEx !== undefined &&
      prevEx.id !== currEx.id &&
      AdjustParse.isNaturalTransition(library, prevEx.endPosition, currEx.position)
    ) {
      chained.push(currItem);
    } else if (currEx !== undefined) {
      swaps.push({
        blockId: block.id,
        originalExerciseId: currEx.id,
        replacementExerciseId: null,
        reason: 'removed to preserve natural mat position transition after neighbor swap',
      });
    }
  }
  return { ...block, items: chained };
}

function trimBlocksForMaxMinutes(
  blocks: ReadonlyArray<PlanBlock>,
  maxMinutes: number,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
): ReadonlyArray<PlanBlock> {
  const capS = maxMinutes * 60;
  let finalBlocks: ReadonlyArray<PlanBlock> = blocks;
  let est = PlannerTiming.estimateSessionSeconds(finalBlocks, library, effectiveEquip);

  if (est > capS * 1.1) {
    finalBlocks = finalBlocks.map((b) => {
      if (b.kind === 'strength_sets' && b.sets > 2) {
        return { ...b, sets: 2, restS: Math.min(b.restS, 45) };
      }
      if (b.kind === 'circuit' && b.rounds > 2) {
        return { ...b, rounds: 2, restBetweenRoundsS: Math.min(b.restBetweenRoundsS, 45) };
      }
      if (b.kind === 'conditioning' && b.format === 'intervals' && (b.rounds ?? 3) > 2) {
        return { ...b, rounds: 2 };
      }
      if (b.kind === 'flow' && b.items.length > 6) {
        return { ...b, items: b.items.slice(0, 6) };
      }
      return b;
    });
    est = PlannerTiming.estimateSessionSeconds(finalBlocks, library, effectiveEquip);
  }

  const mainIndices = finalBlocks
    .map((b, idx) => (b.kind !== 'warm_up' && b.kind !== 'cool_down' ? idx : -1))
    .filter((idx) => idx >= 0);
  const dropIdx = mainIndices.at(-1);
  if (est > capS * 1.15 && mainIndices.length > 1 && dropIdx !== undefined) {
    finalBlocks = finalBlocks.filter((_, idx) => idx !== dropIdx);
  }
  return finalBlocks;
}

function collectInitialUsedIds(
  plan: SessionPlan,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  constraint: ConstraintAdjustment,
): Set<string> {
  const usedIds = new Set<string>();
  for (const block of plan.blocks) {
    if (block.kind === 'ride') {
      continue;
    }
    for (const item of block.items) {
      const ex = library.byId.get(item.exerciseId);
      if (
        ex !== undefined &&
        AdjustParse.violationReasonForExercise(ex, effectiveEquip, library, constraint) ===
          undefined
      ) {
        usedIds.add(ex.id);
      }
    }
  }
  return usedIds;
}

function adjustRideBlock(
  block: RideBlock,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  constraint: ConstraintAdjustment,
  usedIds: Set<string>,
  swaps: ExerciseSwap[],
): Effect.Effect<ReadonlyArray<PlanBlock>, AdjustmentError> {
  const bikeEx = library.byId.get(block.exerciseId);
  const rideViolation =
    bikeEx === undefined
      ? 'bike exercise missing from library'
      : AdjustParse.violationReasonForExercise(bikeEx, effectiveEquip, library, constraint);

  if (rideViolation === undefined) {
    if (constraint.maxIntensity === 1) {
      const tonedRide: RideBlock = {
        ...block,
        segments: block.segments.map((seg) => ({
          ...seg,
          effort: 'easy',
          position: 'seated',
          cadenceRpm: [Math.min(seg.cadenceRpm[0], 85), Math.min(seg.cadenceRpm[1], 95)],
          resistance: [Math.min(seg.resistance[0], 30), Math.min(seg.resistance[1], 38)],
        })),
      };
      return Effect.succeed([tonedRide]);
    }
    return Effect.succeed([block]);
  }

  const sharedFilter = {
    animatedOnly: true,
    excludeIds: usedIds,
    ...(constraint.avoidAreas === undefined ? {} : { avoidAreas: constraint.avoidAreas }),
    ...(constraint.maxIntensity === undefined ? {} : { maxIntensity: constraint.maxIntensity }),
  };

  const wuCandidates = LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
    ...sharedFilter,
    fits: 'warm_up',
    maxImpact: constraint.maxImpact ?? 'none',
  }).slice(0, 4);

  const circuitCandidates = LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
    ...sharedFilter,
    fits: 'circuit',
    maxSetupS: library.blockRules.circuitMaxSetupS,
    ...(constraint.maxImpact === undefined ? {} : { maxImpact: constraint.maxImpact }),
  }).slice(0, 4);

  if (wuCandidates.length < 3 || circuitCandidates.length < 3) {
    return Effect.fail(
      new AdjustmentError({
        reason: rideViolation,
        message: `Ride block cannot be satisfied (${rideViolation}) and no fallback circuit available.`,
      }),
    );
  }

  for (const ex of [...wuCandidates, ...circuitCandidates]) {
    usedIds.add(ex.id);
  }

  const replacementWarmUp: WarmUpBlock = {
    id: 'warmup-off-bike',
    kind: 'warm_up',
    title: 'Off-Bike Joint Warm-Up',
    rounds: 1,
    items: wuCandidates.map((ex) => ({
      exerciseId: ex.id,
      mode: ex.doseModes.includes('work_time') ? 'work_time' : 'hold',
      ...(ex.doseModes.includes('work_time') ? { workS: 40 } : { holdS: 30 }),
      sides: PlannerTiming.defaultSidesFor(ex),
      equipmentOptionIndex:
        LibraryFilter.matchEquipmentOption(ex, effectiveEquip, library.countsAs) ?? null,
    })),
    restAfterS: 20,
  };

  const replacementCircuit: CircuitBlock = {
    id: 'main-off-bike-circuit',
    kind: 'circuit',
    title: 'Constraint-Safe Off-Bike Circuit',
    rounds: 3,
    restBetweenItemsS: 15,
    restBetweenRoundsS: 60,
    items: circuitCandidates.map((ex) => ({
      exerciseId: ex.id,
      mode: ex.doseModes.includes('reps') ? 'reps' : 'work_time',
      ...(ex.doseModes.includes('reps') ? { reps: 10 } : { workS: 40 }),
      sides: PlannerTiming.defaultSidesFor(ex),
      equipmentOptionIndex:
        LibraryFilter.matchEquipmentOption(ex, effectiveEquip, library.countsAs) ?? null,
    })),
    restAfterS: 20,
  };

  swaps.push({
    blockId: block.id,
    originalExerciseId: block.exerciseId,
    replacementExerciseId: replacementCircuit.items[0]?.exerciseId ?? null,
    reason: `replaced ride (${rideViolation}) with off-bike warm-up + circuit`,
  });

  return Effect.succeed([replacementWarmUp, replacementCircuit]);
}

function rebuildItemBlock(
  block: ItemPlanBlock,
  newItems: ReadonlyArray<PlanItem>,
  library: SanitizedLibrary,
  swaps: ExerciseSwap[],
): PlanBlock {
  if (block.kind === 'flow') {
    return repairFlowChain(block, newItems, library, swaps);
  }
  if (block.kind === 'warm_up') {
    return { ...block, items: newItems } satisfies WarmUpBlock;
  }
  if (block.kind === 'circuit') {
    return { ...block, items: newItems } satisfies CircuitBlock;
  }
  if (block.kind === 'strength_sets') {
    return { ...block, items: newItems } satisfies StrengthSetsBlock;
  }
  if (block.kind === 'conditioning') {
    return { ...block, items: newItems } satisfies ConditioningBlock;
  }
  if (block.kind === 'hold_sequence') {
    return { ...block, items: newItems } satisfies HoldSequenceBlock;
  }
  return { ...block, items: newItems } satisfies CoolDownBlock;
}

function adjustItemBlock(
  block: ItemPlanBlock,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  constraint: ConstraintAdjustment,
  usedIds: Set<string>,
  swaps: ExerciseSwap[],
): Effect.Effect<PlanBlock, AdjustmentError> {
  return Effect.gen(function* () {
    const newItems: PlanItem[] = [];
    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      if (item === undefined) {
        continue;
      }
      const ex = library.byId.get(item.exerciseId);
      if (ex === undefined) {
        return yield* Effect.fail(
          new AdjustmentError({
            reason: 'unknown_exercise',
            message: `Unknown exercise '${item.exerciseId}' in block '${block.id}'.`,
          }),
        );
      }

      const violation = AdjustParse.violationReasonForExercise(
        ex,
        effectiveEquip,
        library,
        constraint,
      );
      if (violation === undefined) {
        const matchedOpt =
          LibraryFilter.matchEquipmentOption(ex, effectiveEquip, library.countsAs) ?? null;
        newItems.push({ ...item, equipmentOptionIndex: matchedOpt });
        continue;
      }

      const prevItem = newItems.at(-1);
      const prevEx = prevItem === undefined ? undefined : library.byId.get(prevItem.exerciseId);
      const nextItem = block.items[i + 1];
      const nextEx = nextItem === undefined ? undefined : library.byId.get(nextItem.exerciseId);

      const sub = AdjustParse.pickSubstitute(
        ex,
        block.kind,
        library,
        effectiveEquip,
        constraint,
        usedIds,
        block.kind === 'flow'
          ? {
              ...(prevEx === undefined ? {} : { prevEndPosition: prevEx.endPosition }),
              ...(nextEx === undefined ? {} : { nextStartPosition: nextEx.position }),
            }
          : undefined,
      );

      if (sub === undefined) {
        swaps.push({
          blockId: block.id,
          originalExerciseId: ex.id,
          replacementExerciseId: null,
          reason: `${violation} (removed; no compatible substitute)`,
        });
      } else {
        usedIds.add(sub.id);
        newItems.push(
          AdjustParse.adaptItemForReplacement(item, sub, block.kind, effectiveEquip, library),
        );
        swaps.push({
          blockId: block.id,
          originalExerciseId: ex.id,
          replacementExerciseId: sub.id,
          reason: violation,
        });
      }
    }

    if (newItems.length === 0) {
      return yield* Effect.fail(
        new AdjustmentError({
          reason: constraint.reason ?? 'constraint_conflict',
          message: `All exercises in block '${block.id}' were excluded by constraints with no replacements.`,
        }),
      );
    }

    return rebuildItemBlock(block, newItems, library, swaps);
  });
}

export function adjustSessionPlan(
  plan: SessionPlan,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  constraint: ConstraintAdjustment,
): Effect.Effect<AdjustedSessionResult, AdjustmentError> {
  return Effect.gen(function* () {
    const effectiveEquip = AdjustParse.applyEquipmentConstraints(equipment, constraint);

    if (constraint.lowEnergyShorten === true) {
      return yield* AdjustShorten.buildLowEnergyShortenedPlan(
        plan,
        library,
        effectiveEquip,
        constraint,
      );
    }

    const swaps: ExerciseSwap[] = [];
    const warnings: string[] = [];
    const usedIds = collectInitialUsedIds(plan, library, effectiveEquip, constraint);
    const adjustedBlocks: PlanBlock[] = [];

    for (const block of plan.blocks) {
      if (block.kind === 'ride') {
        const replaced = yield* adjustRideBlock(
          block,
          library,
          effectiveEquip,
          constraint,
          usedIds,
          swaps,
        );
        adjustedBlocks.push(...replaced);
      } else {
        const rebuilt = yield* adjustItemBlock(
          block,
          library,
          effectiveEquip,
          constraint,
          usedIds,
          swaps,
        );
        adjustedBlocks.push(rebuilt);
      }
    }

    const finalBlocks =
      constraint.maxMinutes === undefined
        ? adjustedBlocks
        : trimBlocksForMaxMinutes(adjustedBlocks, constraint.maxMinutes, library, effectiveEquip);
    const targetMinutes = constraint.maxMinutes ?? plan.targetMinutes;
    const estimatedSeconds = PlannerTiming.estimateSessionSeconds(
      finalBlocks,
      library,
      effectiveEquip,
    );

    const adjustedPlan: SessionPlan = {
      ...plan,
      targetMinutes,
      estimatedSeconds,
      blocks: finalBlocks,
      notes: [
        ...(plan.notes ?? []),
        ...(constraint.reason === undefined ? [] : [`Adjusted for: ${constraint.reason}`]),
      ],
    };

    const validation = PlannerValidate.validateSessionPlan(adjustedPlan, library, effectiveEquip);
    if (!validation.valid) {
      return yield* Effect.fail(
        new AdjustmentError({
          reason: constraint.reason ?? 'validation_failed',
          message: `Adjusted session failed validation: ${validation.errors.join('; ')}`,
        }),
      );
    }

    warnings.push(...validation.warnings);
    return { plan: adjustedPlan, swaps, warnings };
  });
}
