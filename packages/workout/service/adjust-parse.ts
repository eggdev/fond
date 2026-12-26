import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import type {
  BodyPosition,
  ConstraintAdjustment,
  DoseMode,
  EquipmentItemSpec,
  ExerciseFit,
  HouseholdEquipment,
  ImpactLevel,
  IntensityLevel,
  PlanItem,
  SanitizedExercise,
  SessionPlan,
} from '@repo/workout/types/workout';

export type ExerciseSwap = {
  readonly blockId: string;
  readonly originalExerciseId: string;
  readonly replacementExerciseId: string | null;
  readonly reason: string;
};

export type AdjustedSessionResult = {
  readonly plan: SessionPlan;
  readonly swaps: ReadonlyArray<ExerciseSwap>;
  readonly warnings: ReadonlyArray<string>;
};

const IMPACT_RANK: Readonly<globalThis.Record<ImpactLevel, number>> = {
  none: 0,
  low: 1,
  high: 2,
};

const AREA_PHRASE_MAP: ReadonlyArray<{
  readonly pattern: RegExp;
  readonly areas: ReadonlyArray<string>;
}> = [
  { pattern: /\b(calves|calf|achilles)\b/iu, areas: ['calves'] },
  { pattern: /\b(knees?|patella)\b/iu, areas: ['knees'] },
  { pattern: /\b(ankles?)\b/iu, areas: ['ankles'] },
  { pattern: /\b(feet|foot|plantar)\b/iu, areas: ['feet'] },
  { pattern: /\b(shins?)\b/iu, areas: ['shins'] },
  { pattern: /\b(quads?|quadriceps?)\b/iu, areas: ['quads'] },
  { pattern: /\b(hamstrings?|hammy|hammies)\b/iu, areas: ['hamstrings'] },
  { pattern: /\b(glutes?|glute|butt)\b/iu, areas: ['glutes'] },
  { pattern: /\b(hip\s+flexors?)\b/iu, areas: ['hip_flexors'] },
  { pattern: /\b(hips?)\b/iu, areas: ['hips'] },
  { pattern: /\b(inner\s+thighs?|groin|adductors?)\b/iu, areas: ['inner_thighs'] },
  { pattern: /\b(outer\s+thighs?|it\s+band)\b/iu, areas: ['outer_thighs'] },
  { pattern: /\b(low(?:er)?\s+back|lumbar)\b/iu, areas: ['lower_back'] },
  { pattern: /\b(upper\s+back|mid\s+back|thoracic)\b/iu, areas: ['upper_back'] },
  { pattern: /\b(spine)\b/iu, areas: ['spine'] },
  { pattern: /\b(neck)\b/iu, areas: ['neck'] },
  { pattern: /\b(shoulders?|rotator\s+cuff)\b/iu, areas: ['shoulders'] },
  { pattern: /\b(chest|pecs?)\b/iu, areas: ['chest'] },
  { pattern: /\b(lats?)\b/iu, areas: ['lats'] },
  { pattern: /\b(traps?|trapezius)\b/iu, areas: ['traps'] },
  { pattern: /\b(biceps?)\b/iu, areas: ['biceps'] },
  { pattern: /\b(triceps?)\b/iu, areas: ['triceps'] },
  { pattern: /\b(elbows?)\b/iu, areas: ['elbows'] },
  { pattern: /\b(wrists?)\b/iu, areas: ['wrists'] },
  { pattern: /\b(forearms?)\b/iu, areas: ['forearms'] },
  { pattern: /\b(obliques?)\b/iu, areas: ['obliques'] },
  { pattern: /\b(core|abs|abdominals?)\b/iu, areas: ['core'] },
];

const PAIN_CONTEXT_RE =
  /\b(sore|hurts?|hurt|pain|painful|tight|tweaked|ache|aching|achy|tender|strained|injured|injury|avoid|skip|protect|sensitive|stiff|bothering|acting\s+up|no\s+load)\b/iu;

function extractAvoidAreas(lower: string): ReadonlyArray<string> {
  const avoidAreasSet = new Set<string>();
  const hasPainContext = PAIN_CONTEXT_RE.test(lower);
  const hasBodyPronoun = /\b(my|left|right)\b/iu.test(lower);

  for (const { pattern, areas } of AREA_PHRASE_MAP) {
    if (pattern.test(lower) && (hasPainContext || hasBodyPronoun)) {
      for (const area of areas) {
        avoidAreasSet.add(area);
      }
    }
  }

  if (
    /\bback\b/iu.test(lower) &&
    !/\b(low(?:er)?|upper|mid)\s+back\b/iu.test(lower) &&
    hasPainContext
  ) {
    avoidAreasSet.add('lower_back');
    avoidAreasSet.add('upper_back');
  }

  return globalThis.Array.from(avoidAreasSet);
}

function extractImpactEnergyAndMinutes(lower: string): {
  readonly maxImpact?: ImpactLevel;
  readonly maxIntensity?: IntensityLevel;
  readonly maxMinutes?: number;
  readonly lowEnergyShorten?: boolean;
} {
  let maxImpact: ImpactLevel | undefined;
  if (
    /\b(no\s+jump(?:ing|s)?|no\s+impact|zero\s+impact|quiet|silent|apartment|baby\s+sleeping|don'?t\s+wake)\b/iu.test(
      lower,
    )
  ) {
    maxImpact = 'none';
  } else if (/\blow\s+impact\b/iu.test(lower)) {
    maxImpact = 'low';
  }

  let lowEnergyShorten: boolean | undefined;
  let maxIntensity: IntensityLevel | undefined;
  if (
    /\b(low\s+energy|tired|exhausted|wiped|beat|gentle|easy\s+day|recovery\s+day|take\s+it\s+easy|not\s+feeling\s+it|burned\s+out|burnt\s+out)\b/iu.test(
      lower,
    )
  ) {
    lowEnergyShorten = true;
    maxIntensity = 1;
    maxImpact = 'none';
  } else if (/\b(moderate|not\s+too\s+hard)\b/iu.test(lower)) {
    maxIntensity = 2;
  }

  let maxMinutes: number | undefined;
  const minuteMatch =
    /(?:shorten\s+to|under|only(?:\s+have)?|max|quick|keep\s+it(?:\s+to)?|make\s+it)?\s*(\d{1,2})\s*(?:min(?:ute)?s?|m\b)/iu.exec(
      lower,
    );
  if (minuteMatch?.[1] !== undefined) {
    const parsed = Math.trunc(Number(minuteMatch[1]));
    if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 90) {
      maxMinutes = parsed;
    }
  } else if (/\bshorten\b/iu.test(lower)) {
    lowEnergyShorten = true;
    maxMinutes = 15;
  }

  if (lowEnergyShorten === true && maxMinutes === undefined) {
    maxMinutes = 15;
  }

  return {
    ...(maxImpact === undefined ? {} : { maxImpact }),
    ...(maxIntensity === undefined ? {} : { maxIntensity }),
    ...(maxMinutes === undefined ? {} : { maxMinutes }),
    ...(lowEnergyShorten === undefined ? {} : { lowEnergyShorten }),
  };
}

function extractEquipmentPrefs(lower: string): {
  readonly onlyEquipment: ReadonlyArray<string>;
  readonly withoutEquipment: ReadonlyArray<string>;
} {
  const onlyEquipmentSet = new Set<string>();
  const withoutEquipmentSet = new Set<string>();

  if (/\b(?:only|just)\s+dumbbells?\b|\bdumbbells?\s+only\b/iu.test(lower)) {
    onlyEquipmentSet.add('dumbbell');
  }
  if (/\b(?:only|just)\s+kettlebells?\b|\bkettlebells?\s+only\b/iu.test(lower)) {
    onlyEquipmentSet.add('kettlebell');
  }
  if (/\b(?:only|just)\s+(?:resistance\s+)?bands?\b|\bbands?\s+only\b/iu.test(lower)) {
    onlyEquipmentSet.add('band');
  }
  if (
    /\b(?:only|just)\s+(?:the\s+)?(?:pilates|reformer)(?:\s+board)?\b|\b(?:pilates|reformer)(?:\s+board)?\s+only\b/iu.test(
      lower,
    )
  ) {
    onlyEquipmentSet.add('pilates_board');
  }
  if (/\b(bodyweight\s+only|no\s+equipment|no\s+gear|no\s+weights?)\b/iu.test(lower)) {
    withoutEquipmentSet.add('dumbbell');
    withoutEquipmentSet.add('kettlebell');
    withoutEquipmentSet.add('band');
    withoutEquipmentSet.add('pilates_board');
    withoutEquipmentSet.add('bike_erg');
    withoutEquipmentSet.add('wall');
  }
  if (
    /\b(no\s+bike|no\s+peloton|no\s+cycling|skip\s+(?:the\s+)?bike|off\s+(?:the\s+)?bike)\b/iu.test(
      lower,
    )
  ) {
    withoutEquipmentSet.add('bike_erg');
  }
  if (/\bno\s+dumbbells?\b/iu.test(lower)) {
    withoutEquipmentSet.add('dumbbell');
  }
  if (/\bno\s+kettlebells?\b/iu.test(lower)) {
    withoutEquipmentSet.add('kettlebell');
  }
  if (/\bno\s+(?:resistance\s+)?bands?\b/iu.test(lower)) {
    withoutEquipmentSet.add('band');
  }
  if (/\b(?:no|skip(?:\s+the)?)\s+(?:pilates|reformer)(?:\s+board)?\b/iu.test(lower)) {
    withoutEquipmentSet.add('pilates_board');
  }

  return {
    onlyEquipment: globalThis.Array.from(onlyEquipmentSet),
    withoutEquipment: globalThis.Array.from(withoutEquipmentSet),
  };
}

export function parseConstraintText(text: string): ConstraintAdjustment {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const avoidAreas = extractAvoidAreas(lower);
  const energy = extractImpactEnergyAndMinutes(lower);
  const { onlyEquipment, withoutEquipment } = extractEquipmentPrefs(lower);

  return {
    ...(avoidAreas.length > 0 ? { avoidAreas } : {}),
    ...energy,
    ...(onlyEquipment.length > 0 ? { onlyEquipment } : {}),
    ...(withoutEquipment.length > 0 ? { withoutEquipment } : {}),
    ...(trimmed.length > 0 ? { reason: trimmed } : {}),
  };
}

export function applyEquipmentConstraints(
  equipment: HouseholdEquipment,
  constraint: ConstraintAdjustment,
): HouseholdEquipment {
  const onlySet =
    constraint.onlyEquipment !== undefined && constraint.onlyEquipment.length > 0
      ? new Set(constraint.onlyEquipment)
      : undefined;
  const withoutSet =
    constraint.withoutEquipment !== undefined && constraint.withoutEquipment.length > 0
      ? new Set(constraint.withoutEquipment)
      : undefined;

  if (onlySet === undefined && withoutSet === undefined) {
    return equipment;
  }

  const next: globalThis.Record<string, EquipmentItemSpec> = {};
  for (const [key, spec] of Object.entries(equipment)) {
    const blocked =
      withoutSet !== undefined &&
      (withoutSet.has(key) ||
        (withoutSet.has('bike') && (key === 'bike_erg' || key === 'air_bike')));
    const allowed = onlySet === undefined || onlySet.has(key);
    next[key] = blocked || !allowed ? { ...spec, count: 0 } : spec;
  }
  return next;
}

export function violationReasonForExercise(
  exercise: SanitizedExercise,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
  constraint: ConstraintAdjustment,
): string | undefined {
  if (constraint.avoidAreas !== undefined && constraint.avoidAreas.length > 0) {
    const avoidSet = new Set(constraint.avoidAreas);
    const hitPrimary = exercise.targets.primary.find((a) => avoidSet.has(a));
    if (hitPrimary !== undefined) {
      return `loads avoided primary area '${hitPrimary}'`;
    }
    const hitSecondary = exercise.targets.secondary.find((a) => avoidSet.has(a));
    if (hitSecondary !== undefined) {
      return `loads avoided secondary area '${hitSecondary}'`;
    }
  }

  if (
    constraint.maxImpact !== undefined &&
    IMPACT_RANK[exercise.impact] > IMPACT_RANK[constraint.maxImpact]
  ) {
    return `impact '${exercise.impact}' exceeds max '${constraint.maxImpact}'`;
  }

  if (constraint.maxIntensity !== undefined && exercise.intensity > constraint.maxIntensity) {
    return `intensity ${exercise.intensity} exceeds max ${constraint.maxIntensity}`;
  }

  if (LibraryFilter.matchEquipmentOption(exercise, equipment, library.countsAs) === undefined) {
    return 'requires excluded or unavailable equipment';
  }

  return undefined;
}

function allowedDoseModesForBlock(blockKind: ExerciseFit): ReadonlyArray<DoseMode> {
  if (blockKind === 'hold_sequence') {
    return ['hold'];
  }
  if (blockKind === 'strength_sets') {
    return ['reps', 'hold'];
  }
  if (blockKind === 'cool_down') {
    return ['hold', 'work_time', 'reps'];
  }
  return ['reps', 'work_time', 'hold'];
}

export function adaptItemForReplacement(
  original: PlanItem,
  replacement: SanitizedExercise,
  blockKind: ExerciseFit,
  equipment: HouseholdEquipment,
  library: SanitizedLibrary,
): PlanItem {
  const optIdx =
    LibraryFilter.matchEquipmentOption(replacement, equipment, library.countsAs) ?? null;
  const sides = PlannerTiming.defaultSidesFor(replacement);
  const allowedByBlock = allowedDoseModesForBlock(blockKind);

  let mode: DoseMode = original.mode;
  if (!allowedByBlock.includes(mode) || !replacement.doseModes.includes(mode)) {
    mode =
      allowedByBlock.find((m) => replacement.doseModes.includes(m)) ??
      allowedByBlock[0] ??
      replacement.defaultMode;
  }

  if (mode === 'reps') {
    const reps = original.reps ?? replacement.typical.reps?.[0] ?? 10;
    return {
      exerciseId: replacement.id,
      mode: 'reps',
      reps: Math.max(4, Math.min(30, reps)),
      sides,
      equipmentOptionIndex: optIdx,
    };
  }
  if (mode === 'hold') {
    const holdS = original.holdS ?? replacement.typical.holdS?.[0] ?? 30;
    return {
      exerciseId: replacement.id,
      mode: 'hold',
      holdS: Math.max(15, Math.min(90, holdS)),
      sides,
      equipmentOptionIndex: optIdx,
    };
  }
  const workS = original.workS ?? replacement.typical.workS?.[0] ?? 40;
  return {
    exerciseId: replacement.id,
    mode: 'work_time',
    workS: Math.max(15, Math.min(90, workS)),
    sides,
    equipmentOptionIndex: optIdx,
  };
}

export function isNaturalTransition(
  library: SanitizedLibrary,
  from: BodyPosition | undefined,
  to: BodyPosition | undefined,
): boolean {
  if (from === undefined || to === undefined || from === to) {
    return true;
  }
  return library.transitions[from]?.[to]?.natural === true;
}

export function pickSubstitute(
  original: SanitizedExercise,
  blockKind: ExerciseFit,
  library: SanitizedLibrary,
  effectiveEquip: HouseholdEquipment,
  constraint: ConstraintAdjustment,
  usedIds: ReadonlySet<string>,
  flowNeighbors?: {
    readonly prevEndPosition?: BodyPosition;
    readonly nextStartPosition?: BodyPosition;
  },
): SanitizedExercise | undefined {
  const passesAll = (candidate: SanitizedExercise): boolean => {
    if (candidate.id === original.id || usedIds.has(candidate.id)) {
      return false;
    }
    if (!candidate.fits.includes(blockKind)) {
      return false;
    }
    if (blockKind === 'flow' && candidate.equipment.length > 0) {
      return false;
    }
    if (blockKind === 'circuit' && candidate.setupS > library.blockRules.circuitMaxSetupS) {
      return false;
    }
    if (violationReasonForExercise(candidate, effectiveEquip, library, constraint) !== undefined) {
      return false;
    }
    if (blockKind === 'flow' && flowNeighbors !== undefined) {
      if (!isNaturalTransition(library, flowNeighbors.prevEndPosition, candidate.position)) {
        return false;
      }
      if (!isNaturalTransition(library, candidate.endPosition, flowNeighbors.nextStartPosition)) {
        return false;
      }
    }
    return true;
  };

  const declaredSubs: SanitizedExercise[] = [];
  for (const subId of original.substitutes) {
    const sub = library.byId.get(subId);
    if (sub !== undefined && passesAll(sub)) {
      declaredSubs.push(sub);
    }
  }
  const sortedSubs = declaredSubs.toSorted(LibraryFilter.compareExercisesDeterministically);
  if (sortedSubs[0] !== undefined) {
    return sortedSubs[0];
  }

  const common = {
    fits: blockKind,
    noEquipmentOnly: blockKind === 'flow',
    ...(blockKind === 'circuit' ? { maxSetupS: library.blockRules.circuitMaxSetupS } : {}),
    ...(constraint.avoidAreas === undefined ? {} : { avoidAreas: constraint.avoidAreas }),
    ...(constraint.maxImpact === undefined ? {} : { maxImpact: constraint.maxImpact }),
    ...(constraint.maxIntensity === undefined ? {} : { maxIntensity: constraint.maxIntensity }),
    excludeIds: usedIds,
  };

  const tiers = [
    LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
      ...common,
      region: original.region,
      patterns: original.patterns,
    }),
    LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
      ...common,
      patterns: original.patterns,
    }),
    LibraryFilter.filterAvailableExercises(library, effectiveEquip, {
      ...common,
      region: original.region,
    }),
    LibraryFilter.filterAvailableExercises(library, effectiveEquip, common),
  ];

  for (const tier of tiers) {
    const match = tier.find(passesAll);
    if (match !== undefined) {
      return match;
    }
  }
  return undefined;
}
