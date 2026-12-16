import * as AdjustParse from '@repo/workout/service/adjust-parse';
import type { AdjustedSessionResult, ExerciseSwap } from '@repo/workout/service/adjust-parse';
import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import * as PlannerValidate from '@repo/workout/service/planner-validate';
import { AdjustmentError } from '@repo/workout/types/adjustment-error';
import type {
  ConstraintAdjustment,
  CoolDownBlock,
  ExerciseFit,
  HoldSequenceBlock,
  HouseholdEquipment,
  PlanBlock,
  PlanItem,
  SanitizedExercise,
  SessionPlan,
  WarmUpBlock,
} from '@repo/workout/types/workout';
import { Effect } from 'effect';

function collectTrimmedMainSwaps(plan: SessionPlan): ExerciseSwap[] {
  const swaps: ExerciseSwap[] = [];
  for (const block of plan.blocks) {
    if (block.kind === 'warm_up' || block.kind === 'cool_down') {
      continue;
    }
    if (block.kind === 'ride') {
      swaps.push({
        blockId: block.id,
        originalExerciseId: block.exerciseId,
        replacementExerciseId: null,
        reason: 'low-energy shorten: swapped to gentle mobility & stretching',
      });
      continue;
    }
    for (const item of block.items) {
      swaps.push({
        blockId: block.id,
        originalExerciseId: item.exerciseId,
        replacementExerciseId: null,
        reason: 'low-energy shorten: trimmed volume for 12-15 min recovery session',
      });
    }
  }
  return swaps;
}

function buildGentlePlanItem(
  ex: SanitizedExercise,
  mode: 'work_time' | 'hold',
  secondsEach: number,
): PlanItem {
  const sides = PlannerTiming.defaultSidesFor(ex);
  const perSide = sides === 'both' ? secondsEach : Math.max(20, Math.round(secondsEach / 2));

  if (mode === 'hold' && ex.doseModes.includes('hold')) {
    return {
      exerciseId: ex.id,
      mode: 'hold',
      holdS: perSide,
      sides,
      equipmentOptionIndex: null,
    };
  }
  if (ex.doseModes.includes('work_time')) {
    return {
      exerciseId: ex.id,
      mode: 'work_time',
      workS: sides === 'each' ? perSide : secondsEach,
      sides,
      equipmentOptionIndex: null,
    };
  }
  if (ex.doseModes.includes('hold')) {
    return {
      exerciseId: ex.id,
      mode: 'hold',
      holdS: perSide,
      sides,
      equipmentOptionIndex: null,
    };
  }
  return {
    exerciseId: ex.id,
    mode: 'reps',
    reps: 8,
    sides,
    equipmentOptionIndex: null,
  };
}

function pickGentleItems(
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  gentleConstraint: ConstraintAdjustment,
  usedIds: Set<string>,
  fit: ExerciseFit,
  count: number,
  mode: 'work_time' | 'hold',
  secondsEach: number,
): PlanItem[] {
  const avoidFilter =
    gentleConstraint.avoidAreas === undefined ? {} : { avoidAreas: gentleConstraint.avoidAreas };
  const pool = LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
    fits: fit,
    kinds: ['stretch', 'mobility', 'yoga_pose', 'breath'],
    maxIntensity: 1,
    maxImpact: 'none',
    noEquipmentOnly: true,
    animatedOnly: true,
    excludeIds: usedIds,
    ...avoidFilter,
  });
  const candidates =
    pool.length >= count
      ? pool
      : LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
          fits: fit,
          maxIntensity: 1,
          maxImpact: 'none',
          excludeIds: usedIds,
          ...avoidFilter,
        });

  const items: PlanItem[] = [];
  for (const ex of candidates) {
    if (items.length >= count) {
      break;
    }
    if (usedIds.has(ex.id)) {
      continue;
    }
    usedIds.add(ex.id);
    items.push(buildGentlePlanItem(ex, mode, secondsEach));
  }
  return items;
}

function collectCompliantWarmUp(
  plan: SessionPlan,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  gentleConstraint: ConstraintAdjustment,
  usedIds: Set<string>,
): PlanItem[] {
  const warmUpItems: PlanItem[] = [];
  const existingWarmUp = plan.blocks.find((b): b is WarmUpBlock => b.kind === 'warm_up');
  if (existingWarmUp !== undefined) {
    for (const item of existingWarmUp.items) {
      if (warmUpItems.length >= 4) {
        break;
      }
      const ex = library.byId.get(item.exerciseId);
      if (
        ex !== undefined &&
        AdjustParse.violationReasonForExercise(ex, effectiveEquip, library, gentleConstraint) ===
          undefined
      ) {
        usedIds.add(ex.id);
        const sides = PlannerTiming.defaultSidesFor(ex);
        const usesWork = ex.doseModes.includes('work_time');
        warmUpItems.push({
          exerciseId: ex.id,
          mode: usesWork ? 'work_time' : 'hold',
          ...(usesWork
            ? { workS: sides === 'each' ? 20 : 40 }
            : { holdS: sides === 'both' ? 40 : 20 }),
          sides,
          equipmentOptionIndex:
            LibraryFilter.matchEquipmentOption(ex, effectiveEquip, library.countsAs) ?? null,
        });
      }
    }
  }
  if (warmUpItems.length < 4) {
    warmUpItems.push(
      ...pickGentleItems(
        library,
        effectiveEquip,
        gentleConstraint,
        usedIds,
        'warm_up',
        4 - warmUpItems.length,
        'work_time',
        40,
      ),
    );
  }
  return warmUpItems;
}

export function buildLowEnergyShortenedPlan(
  plan: SessionPlan,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  constraint: ConstraintAdjustment,
): Effect.Effect<AdjustedSessionResult, AdjustmentError> {
  return Effect.gen(function* () {
    const targetMinutes = Math.max(12, Math.min(15, constraint.maxMinutes ?? 14));
    const gentleConstraint: ConstraintAdjustment = {
      ...constraint,
      maxIntensity: 1,
      maxImpact: 'none',
    };

    const swaps = collectTrimmedMainSwaps(plan);
    const warnings: string[] = [];
    const usedIds = new Set<string>();

    const warmUpItems = collectCompliantWarmUp(
      plan,
      library,
      effectiveEquip,
      gentleConstraint,
      usedIds,
    );
    const holdItems = pickGentleItems(
      library,
      effectiveEquip,
      gentleConstraint,
      usedIds,
      'hold_sequence',
      6,
      'hold',
      60,
    );
    if (holdItems.length < 3) {
      return yield* Effect.fail(
        new AdjustmentError({
          reason: constraint.reason ?? 'low_energy_shorten',
          message: 'Unable to assemble a gentle shortened hold sequence under current constraints.',
        }),
      );
    }

    const coolDownItems = pickGentleItems(
      library,
      effectiveEquip,
      gentleConstraint,
      usedIds,
      'cool_down',
      3,
      'hold',
      55,
    );
    if (coolDownItems.length < 3) {
      return yield* Effect.fail(
        new AdjustmentError({
          reason: constraint.reason ?? 'low_energy_shorten',
          message: 'Unable to assemble a shortened cool-down under current constraints.',
        }),
      );
    }

    const warmUpBlock: WarmUpBlock = {
      id: 'warmup-shortened',
      kind: 'warm_up',
      title: 'Gentle Warm-Up & Joint Prep',
      rounds: 1,
      items: warmUpItems,
      restAfterS: 15,
    };
    const mainBlock: HoldSequenceBlock = {
      id: 'main-gentle-holds',
      kind: 'hold_sequence',
      title: 'Low-Energy Mobility & Stretch Sequence',
      items: holdItems,
      restAfterS: 15,
    };
    const coolDownBlock: CoolDownBlock = {
      id: 'cooldown-shortened',
      kind: 'cool_down',
      title: 'Restorative Cool-Down',
      items: coolDownItems,
    };

    const blocks: ReadonlyArray<PlanBlock> = [warmUpBlock, mainBlock, coolDownBlock];
    const estimatedSeconds = PlannerTiming.estimateSessionSeconds(blocks, library, effectiveEquip);

    const adjustedPlan: SessionPlan = {
      ...plan,
      id: `${plan.id}-shortened`,
      title: `${plan.title} (Shortened Recovery)`,
      targetMinutes,
      estimatedSeconds,
      blocks,
      notes: [
        ...(plan.notes ?? []),
        `Shortened to ~${Math.round(estimatedSeconds / 60)} min gentle stretching & mobility session.`,
      ],
    };

    const validation = PlannerValidate.validateSessionPlan(adjustedPlan, library, effectiveEquip);
    if (!validation.valid) {
      return yield* Effect.fail(
        new AdjustmentError({
          reason: constraint.reason ?? 'low_energy_shorten',
          message: `Shortened plan failed validation: ${validation.errors.join('; ')}`,
        }),
      );
    }

    warnings.push(...validation.warnings);
    return { plan: adjustedPlan, swaps, warnings };
  });
}
