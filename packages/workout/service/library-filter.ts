import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryParse from '@repo/workout/service/library-parse';
import type { EquipmentCountsAs } from '@repo/workout/service/library-parse';
import type {
  AnimationStatus,
  BodyPosition,
  ConfidenceLevel,
  EquipmentItemSpec,
  EquipmentRequirement,
  ExerciseFit,
  ExerciseKind,
  HouseholdEquipment,
  ImpactLevel,
  IntensityLevel,
  Region,
  SanitizedExercise,
  SkillLevel,
} from '@repo/workout/types/workout';

export type ExerciseFilterQuery = {
  readonly fits?: ExerciseFit | ReadonlyArray<ExerciseFit>;
  readonly region?: Region | ReadonlyArray<Region>;
  readonly areas?: ReadonlyArray<string>;
  readonly primaryAreasOnly?: boolean;
  readonly patterns?: ReadonlyArray<string>;
  readonly avoidAreas?: ReadonlyArray<string>;
  readonly kinds?: ReadonlyArray<ExerciseKind>;
  readonly position?: BodyPosition | ReadonlyArray<BodyPosition>;
  readonly maxIntensity?: IntensityLevel;
  readonly maxImpact?: ImpactLevel;
  readonly maxSkill?: SkillLevel;
  readonly maxSetupS?: number;
  readonly animatedOnly?: boolean;
  readonly noEquipmentOnly?: boolean;
  readonly excludeIds?: ReadonlySet<string> | ReadonlyArray<string>;
  readonly usesEquipment?: ReadonlyArray<string>;
  readonly withoutEquipment?: ReadonlyArray<string>;
  readonly onlyEquipment?: ReadonlyArray<string>;
};

const IMPACT_RANK: Readonly<globalThis.Record<ImpactLevel, number>> = {
  none: 0,
  low: 1,
  high: 2,
};
const ANIMATION_RANK: Readonly<globalThis.Record<AnimationStatus, number>> = {
  done: 0,
  approximate: 1,
  none: 2,
};
const CONFIDENCE_RANK: Readonly<globalThis.Record<ConfidenceLevel, number>> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function effectiveEquipmentCount(
  item: string,
  equipment: HouseholdEquipment,
  countsAs: EquipmentCountsAs = LibraryParse.DEFAULT_EQUIPMENT_COUNTS_AS,
  visited = new Set<string>(),
): number {
  if (visited.has(item)) {
    return 0;
  }
  visited.add(item);

  let total = equipment[item]?.count ?? 0;
  const aliases = countsAs[item];
  if (aliases !== undefined) {
    for (const alias of aliases) {
      total += effectiveEquipmentCount(alias, equipment, countsAs, visited);
    }
  }
  return total;
}

export function matchEquipmentOption(
  exercise: SanitizedExercise,
  equipment: HouseholdEquipment,
  countsAs: EquipmentCountsAs = LibraryParse.DEFAULT_EQUIPMENT_COUNTS_AS,
): number | null | undefined {
  if (exercise.equipment.length === 0) {
    return null;
  }
  for (let i = 0; i < exercise.equipment.length; i++) {
    const option = exercise.equipment[i];
    if (option === undefined) {
      continue;
    }
    const satisfied = option.every(
      (req) => effectiveEquipmentCount(req.item, equipment, countsAs) >= req.count,
    );
    if (satisfied) {
      return i;
    }
  }
  return undefined;
}

function buildEffectiveEquipment(
  equipment: HouseholdEquipment,
  onlyEquipment?: ReadonlyArray<string>,
  withoutEquipment?: ReadonlyArray<string>,
): HouseholdEquipment {
  const onlySet =
    onlyEquipment !== undefined && onlyEquipment.length > 0 ? new Set(onlyEquipment) : undefined;
  const withoutSet =
    withoutEquipment !== undefined && withoutEquipment.length > 0
      ? new Set(withoutEquipment)
      : undefined;

  if (onlySet === undefined && withoutSet === undefined) {
    return equipment;
  }

  const next: globalThis.Record<string, EquipmentItemSpec> = {};
  for (const [key, spec] of Object.entries(equipment)) {
    const blockedByWithout =
      withoutSet !== undefined &&
      (withoutSet.has(key) ||
        (withoutSet.has('bike') && (key === 'bike_erg' || key === 'air_bike')));
    const allowedByOnly = onlySet === undefined || onlySet.has(key);
    next[key] = blockedByWithout || !allowedByOnly ? { ...spec, count: 0 } : spec;
  }
  return next;
}

function optionUsesAny(
  option: ReadonlyArray<EquipmentRequirement>,
  requested: ReadonlySet<string>,
  countsAs: EquipmentCountsAs,
): boolean {
  return option.some((req) => {
    if (requested.has(req.item)) {
      return true;
    }
    const aliases = countsAs[req.item];
    return aliases !== undefined && aliases.some((alias) => requested.has(alias));
  });
}

function toReadonlyList<T extends string>(
  value: T | ReadonlyArray<T> | undefined,
): ReadonlyArray<T> | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    return [value];
  }
  return value;
}

function toNonEmptySet<T extends string>(values: ReadonlyArray<T> | undefined): Set<T> | undefined {
  return values !== undefined && values.length > 0 ? new Set(values) : undefined;
}

function toExcludeSet(
  excludeIds: ReadonlySet<string> | ReadonlyArray<string> | undefined,
): ReadonlySet<string> | undefined {
  if (excludeIds === undefined) {
    return undefined;
  }
  if (excludeIds instanceof Set) {
    return excludeIds;
  }
  return new Set(excludeIds);
}

type PreparedFilter = {
  readonly effectiveEquip: HouseholdEquipment;
  readonly fitsList: ReadonlyArray<ExerciseFit> | undefined;
  readonly regionList: ReadonlyArray<Region> | undefined;
  readonly posList: ReadonlyArray<BodyPosition> | undefined;
  readonly areasSet: Set<string> | undefined;
  readonly patternsSet: Set<string> | undefined;
  readonly avoidSet: Set<string> | undefined;
  readonly kindsSet: Set<ExerciseKind> | undefined;
  readonly excludeSet: ReadonlySet<string> | undefined;
  readonly usesEquipSet: Set<string> | undefined;
  readonly maxImpactRank: number | undefined;
  readonly query: ExerciseFilterQuery;
};

function matchesDifficultyAndMeta(ex: SanitizedExercise, f: PreparedFilter): boolean {
  if (f.fitsList !== undefined && !f.fitsList.some((fit) => ex.fits.includes(fit))) {
    return false;
  }
  if (f.regionList !== undefined && !f.regionList.includes(ex.region)) {
    return false;
  }
  if (f.posList !== undefined && !f.posList.includes(ex.position)) {
    return false;
  }
  if (f.kindsSet !== undefined && !f.kindsSet.has(ex.kind)) {
    return false;
  }
  if (f.query.maxIntensity !== undefined && ex.intensity > f.query.maxIntensity) {
    return false;
  }
  if (f.maxImpactRank !== undefined && IMPACT_RANK[ex.impact] > f.maxImpactRank) {
    return false;
  }
  if (f.query.maxSkill !== undefined && ex.skill > f.query.maxSkill) {
    return false;
  }
  if (f.query.maxSetupS !== undefined && ex.setupS > f.query.maxSetupS) {
    return false;
  }
  return !(f.query.animatedOnly === true && ex.animation.status === 'none');
}

function matchesAreasAndPatterns(ex: SanitizedExercise, f: PreparedFilter): boolean {
  if (f.avoidSet !== undefined) {
    const avoid = f.avoidSet;
    const hitsAvoid =
      ex.targets.primary.some((area) => avoid.has(area)) ||
      ex.targets.secondary.some((area) => avoid.has(area));
    if (hitsAvoid) {
      return false;
    }
  }
  if (f.areasSet !== undefined) {
    const areas = f.areasSet;
    const matchesPrimary = ex.targets.primary.some((area) => areas.has(area));
    const matchesSecondary =
      f.query.primaryAreasOnly === true
        ? false
        : ex.targets.secondary.some((area) => areas.has(area));
    if (!matchesPrimary && !matchesSecondary) {
      return false;
    }
  }
  if (f.patternsSet !== undefined) {
    const pats = f.patternsSet;
    if (!ex.patterns.some((p) => pats.has(p))) {
      return false;
    }
  }
  return true;
}

function matchesExercise(
  ex: SanitizedExercise,
  library: SanitizedLibrary,
  f: PreparedFilter,
): boolean {
  if (f.excludeSet?.has(ex.id)) {
    return false;
  }
  if (f.query.noEquipmentOnly === true && ex.equipment.length > 0) {
    return false;
  }
  const matchedOption = matchEquipmentOption(ex, f.effectiveEquip, library.countsAs);
  if (matchedOption === undefined) {
    return false;
  }
  if (f.usesEquipSet !== undefined) {
    if (matchedOption === null) {
      return false;
    }
    const option = ex.equipment[matchedOption];
    if (option === undefined || !optionUsesAny(option, f.usesEquipSet, library.countsAs)) {
      return false;
    }
  }
  return matchesDifficultyAndMeta(ex, f) && matchesAreasAndPatterns(ex, f);
}

export function compareExercisesDeterministically(
  a: SanitizedExercise,
  b: SanitizedExercise,
): number {
  const animDiff = ANIMATION_RANK[a.animation.status] - ANIMATION_RANK[b.animation.status];
  if (animDiff !== 0) {
    return animDiff;
  }
  const confDiff = CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence];
  if (confDiff !== 0) {
    return confDiff;
  }
  const usageDiff = b.usageCount - a.usageCount;
  if (usageDiff !== 0) {
    return usageDiff;
  }
  return a.id.localeCompare(b.id);
}

export function filterAvailableExercises(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  query: ExerciseFilterQuery = {},
): ReadonlyArray<SanitizedExercise> {
  const prepared: PreparedFilter = {
    effectiveEquip: buildEffectiveEquipment(equipment, query.onlyEquipment, query.withoutEquipment),
    fitsList: toReadonlyList(query.fits),
    regionList: toReadonlyList(query.region),
    posList: toReadonlyList(query.position),
    areasSet: toNonEmptySet(query.areas),
    patternsSet: toNonEmptySet(query.patterns),
    avoidSet: toNonEmptySet(query.avoidAreas),
    kindsSet: toNonEmptySet(query.kinds),
    excludeSet: toExcludeSet(query.excludeIds),
    usesEquipSet: toNonEmptySet(query.usesEquipment),
    maxImpactRank: query.maxImpact === undefined ? undefined : IMPACT_RANK[query.maxImpact],
    query,
  };

  return library.exercises
    .filter((ex) => matchesExercise(ex, library, prepared))
    .toSorted(compareExercisesDeterministically);
}
