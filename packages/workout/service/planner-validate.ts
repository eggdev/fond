import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import type {
  HouseholdEquipment,
  PlanBlock,
  RideBlock,
  RideSegment,
  SanitizedExercise,
  SessionPlan,
} from '@repo/workout/types/workout';

export type SessionValidationReport = {
  readonly valid: boolean;
  readonly errors: ReadonlyArray<string>;
  readonly warnings: ReadonlyArray<string>;
  readonly estimatedSeconds: number;
};

const MAIN_BLOCK_KINDS = new Set<PlanBlock['kind']>([
  'flow',
  'circuit',
  'strength_sets',
  'conditioning',
  'hold_sequence',
  'ride',
]);

function rideBlockOpensSession(block: PlanBlock, minWarmUpS: number): boolean {
  if (block.kind !== 'ride') {
    return false;
  }
  let warmUpS = 0;
  for (const seg of block.segments) {
    if (seg.type !== 'warm_up') {
      break;
    }
    if (seg.effort !== 'easy') {
      return false;
    }
    warmUpS += seg.seconds;
  }
  return warmUpS >= minWarmUpS;
}

function rideBlockClosesSession(block: PlanBlock, minCoolDownS: number): boolean {
  if (block.kind !== 'ride') {
    return false;
  }
  let coolDownS = 0;
  for (let i = block.segments.length - 1; i >= 0; i--) {
    const seg = block.segments[i];
    if (seg === undefined || seg.type !== 'cool_down') {
      break;
    }
    if (seg.effort !== 'easy') {
      return false;
    }
    coolDownS += seg.seconds;
  }
  return coolDownS >= minCoolDownS;
}

function validateRideSegmentBounds(
  blockId: string,
  index: number,
  seg: RideSegment,
  rules: SanitizedLibrary['blockRules'],
  errors: string[],
): void {
  if (seg.seconds < 10 || seg.seconds > 1200) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: seconds ${seg.seconds} out of [10, 1200].`,
    );
  }
  const [cadLow, cadHigh] = seg.cadenceRpm;
  if (
    cadLow < 40 ||
    cadHigh > 130 ||
    cadLow > cadHigh ||
    cadHigh - cadLow > rules.rideMaxCadenceSpread
  ) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: invalid cadence range [${cadLow}, ${cadHigh}].`,
    );
  }
  const [resLow, resHigh] = seg.resistance;
  if (
    resLow < 0 ||
    resHigh > 100 ||
    resLow > resHigh ||
    resHigh - resLow > rules.rideMaxResistanceSpread
  ) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: invalid resistance range [${resLow}, ${resHigh}].`,
    );
  }
  if (seg.position === 'standing' && cadHigh > rules.rideStandingMaxCadence) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: standing cadence ${cadHigh} exceeds ${rules.rideStandingMaxCadence} rpm.`,
    );
  }
}

function validateRideSegmentEffort(
  blockId: string,
  index: number,
  seg: RideSegment,
  rules: SanitizedLibrary['blockRules'],
  errors: string[],
): void {
  if (seg.type === 'sprint' && seg.seconds > rules.rideMaxSprintSeconds) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: sprint seconds ${seg.seconds} exceeds ${rules.rideMaxSprintSeconds}s.`,
    );
  }
  if (seg.effort === 'all_out' && seg.seconds > rules.rideMaxAllOutSeconds) {
    errors.push(
      `Ride block '${blockId}' segment ${index}: all_out seconds ${seg.seconds} exceeds ${rules.rideMaxAllOutSeconds}s.`,
    );
  }
  if ((seg.type === 'warm_up' || seg.type === 'cool_down') && seg.effort !== 'easy') {
    errors.push(`Ride block '${blockId}' segment ${index}: ${seg.type} must have 'easy' effort.`);
  }
  if (seg.type === 'recovery' && seg.effort !== 'easy' && seg.effort !== 'moderate') {
    errors.push(`Ride block '${blockId}' segment ${index}: recovery must be easy or moderate.`);
  }
}

function validateRideBlock(
  block: RideBlock,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  errors: string[],
): void {
  const rules = library.blockRules;
  if (block.exerciseId !== 'bike-erg' && block.exerciseId !== 'bike') {
    errors.push(`Ride block '${block.id}' uses invalid bike exercise '${block.exerciseId}'.`);
  }
  const bikeEx = library.byId.get(block.exerciseId);
  if (bikeEx === undefined) {
    errors.push(`Ride exercise '${block.exerciseId}' not found in library.`);
  } else if (
    LibraryFilter.matchEquipmentOption(bikeEx, equipment, library.countsAs) === undefined
  ) {
    errors.push(
      `Ride exercise '${block.exerciseId}' requires bike equipment not present in household profile.`,
    );
  }
  if (block.segments.length === 0) {
    errors.push(`Ride block '${block.id}' has no segments.`);
  }

  let seenNonWarmUp = false;
  let seenCoolDown = false;
  for (let i = 0; i < block.segments.length; i++) {
    const seg = block.segments[i];
    if (seg === undefined) {
      continue;
    }
    if (seg.type === 'warm_up' && seenNonWarmUp) {
      errors.push(
        `Ride block '${block.id}' segment ${i}: warm_up cannot appear after main segments.`,
      );
    }
    if (seg.type !== 'warm_up') {
      seenNonWarmUp = true;
    }
    if (seg.type === 'cool_down') {
      seenCoolDown = true;
    }
    if (seenCoolDown && seg.type !== 'cool_down') {
      errors.push(`Ride block '${block.id}' segment ${i}: non-cool_down segment after cool_down.`);
    }
    validateRideSegmentBounds(block.id, i, seg, rules, errors);
    validateRideSegmentEffort(block.id, i, seg, rules, errors);
  }
}

function validateCircuitExercises(
  blockId: string,
  resolvedExs: ReadonlyArray<SanitizedExercise>,
  circuitEquipSet: Set<string>,
  maxItems: number,
  errors: string[],
  warnings: string[],
): void {
  if (circuitEquipSet.size > maxItems) {
    errors.push(
      `Circuit block '${blockId}': uses ${circuitEquipSet.size} distinct equipment items (max ${maxItems}).`,
    );
  }
  for (let i = 1; i < resolvedExs.length; i++) {
    const prev = resolvedExs[i - 1];
    const curr = resolvedExs[i];
    if (
      prev !== undefined &&
      curr !== undefined &&
      prev.targets.primary[0] !== undefined &&
      prev.targets.primary[0] === curr.targets.primary[0]
    ) {
      warnings.push(
        `Circuit block '${blockId}': back-to-back primary area '${curr.targets.primary[0]}' (${prev.id} -> ${curr.id}).`,
      );
    }
  }
}

function validateFlowTransitions(
  blockId: string,
  resolvedExs: ReadonlyArray<SanitizedExercise>,
  library: SanitizedLibrary,
  errors: string[],
): void {
  for (let i = 1; i < resolvedExs.length; i++) {
    const prev = resolvedExs[i - 1];
    const curr = resolvedExs[i];
    if (prev === undefined || curr === undefined) {
      continue;
    }
    if (prev.id === curr.id) {
      errors.push(`Flow block '${blockId}': exercise '${curr.id}' repeats back-to-back.`);
    }
    if (prev.endPosition !== curr.position) {
      const transition = library.transitions[prev.endPosition]?.[curr.position];
      if (transition === undefined || !transition.natural) {
        errors.push(
          `Flow block '${blockId}': unnatural position transition ${prev.endPosition} -> ${curr.position} (${prev.id} -> ${curr.id}).`,
        );
      }
    }
  }
}

function validateStandardBlockItem(
  block: Exclude<PlanBlock, RideBlock>,
  item: Exclude<PlanBlock, RideBlock>['items'][number],
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  circuitEquipSet: Set<string>,
  resolvedExs: SanitizedExercise[],
  errors: string[],
): void {
  const rules = library.blockRules;
  const ex = library.byId.get(item.exerciseId);
  if (ex === undefined) {
    errors.push(`Block '${block.id}': unknown exercise '${item.exerciseId}'.`);
    return;
  }
  resolvedExs.push(ex);
  if (!ex.fits.includes(block.kind)) {
    errors.push(`Block '${block.id}': exercise '${ex.id}' does not fit '${block.kind}'.`);
  }
  const matched = LibraryFilter.matchEquipmentOption(ex, equipment, library.countsAs);
  if (matched === undefined) {
    errors.push(
      `Block '${block.id}': exercise '${ex.id}' requires equipment not owned by household.`,
    );
  } else if (item.equipmentOptionIndex !== undefined && item.equipmentOptionIndex !== null) {
    const chosenOpt = ex.equipment[item.equipmentOptionIndex];
    if (chosenOpt === undefined) {
      errors.push(
        `Block '${block.id}': invalid equipmentOptionIndex ${item.equipmentOptionIndex} for '${ex.id}'.`,
      );
    } else if (block.kind === 'circuit') {
      for (const req of chosenOpt) {
        circuitEquipSet.add(req.item);
      }
    }
  } else if (matched !== null && block.kind === 'circuit') {
    for (const req of ex.equipment[matched] ?? []) {
      circuitEquipSet.add(req.item);
    }
  }

  if (block.kind === 'flow' && ex.equipment.length > 0) {
    errors.push(
      `Flow block '${block.id}': exercise '${ex.id}' requires equipment (flows must be bodyweight).`,
    );
  }
  if (block.kind === 'circuit' && ex.setupS > rules.circuitMaxSetupS) {
    errors.push(
      `Circuit block '${block.id}': exercise '${ex.id}' setupS ${ex.setupS} exceeds ${rules.circuitMaxSetupS}s.`,
    );
  }
}

function validateStandardBlock(
  block: Exclude<PlanBlock, RideBlock>,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  errors: string[],
  warnings: string[],
): void {
  const rules = library.blockRules;
  if (block.items.length === 0) {
    errors.push(`Block '${block.id}' (${block.kind}) has no items.`);
    return;
  }

  const circuitEquipSet = new Set<string>();
  const resolvedExs: SanitizedExercise[] = [];

  for (const item of block.items) {
    validateStandardBlockItem(
      block,
      item,
      library,
      equipment,
      circuitEquipSet,
      resolvedExs,
      errors,
    );
  }

  if (block.kind === 'circuit') {
    validateCircuitExercises(
      block.id,
      resolvedExs,
      circuitEquipSet,
      rules.circuitMaxEquipmentItems,
      errors,
      warnings,
    );
  }
  if (block.kind === 'flow') {
    validateFlowTransitions(block.id, resolvedExs, library, errors);
  }
}

export function validateSessionPlan(
  plan: SessionPlan,
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
): SessionValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rules = library.blockRules;

  if (plan.blocks.length === 0) {
    return {
      valid: false,
      errors: ['Session plan must contain at least one block.'],
      warnings: [],
      estimatedSeconds: 0,
    };
  }

  const first = plan.blocks[0];
  const last = plan.blocks.at(-1);
  if (
    first !== undefined &&
    first.kind !== 'warm_up' &&
    !rideBlockOpensSession(first, rules.rideOpensMinS)
  ) {
    errors.push(
      `First block must be 'warm_up' or a 'ride' opening with >=${rules.rideOpensMinS}s easy warm_up segments.`,
    );
  }
  if (
    last !== undefined &&
    last.kind !== 'cool_down' &&
    !rideBlockClosesSession(last, rules.rideClosesMinS)
  ) {
    errors.push(
      `Last block must be 'cool_down' or a 'ride' closing with >=${rules.rideClosesMinS}s easy cool_down segments.`,
    );
  }

  const mainCount = plan.blocks.filter((b) => MAIN_BLOCK_KINDS.has(b.kind)).length;
  if (mainCount < 1 || mainCount > 6) {
    errors.push(`Session must have between 1 and 6 main blocks (found ${mainCount}).`);
  }

  for (const block of plan.blocks) {
    if (block.kind === 'ride') {
      validateRideBlock(block, library, equipment, errors);
    } else {
      validateStandardBlock(block, library, equipment, errors, warnings);
    }
  }

  const estimatedSeconds = PlannerTiming.estimateSessionSeconds(plan.blocks, library, equipment);
  const targetS = plan.targetMinutes * 60;
  const maxDelta = Math.max(180, targetS * Math.max(rules.minutesTolerance, 0.25));
  if (Math.abs(estimatedSeconds - targetS) > maxDelta) {
    warnings.push(
      `Estimated duration ${Math.round(estimatedSeconds / 60)}m differs from target ${plan.targetMinutes}m.`,
    );
  }

  return { valid: errors.length === 0, errors, warnings, estimatedSeconds };
}
