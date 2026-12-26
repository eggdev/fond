import type {
  EquipmentItemSpec,
  EquipmentRequirement,
  HouseholdEquipment,
  IntensityLevel,
  RangeTuple,
  SkillLevel,
  TypicalDose,
} from '@repo/workout/types/workout';
import { Array } from 'effect';

export type EquipmentCountsAs = Readonly<globalThis.Record<string, ReadonlyArray<string>>>;

export type PositionTransition = {
  readonly seconds: number;
  readonly natural: boolean;
  readonly basis: string;
};

export type PositionTransitionMap = Readonly<
  globalThis.Record<string, Readonly<globalThis.Record<string, PositionTransition>>>
>;

export type BlockRulesSummary = {
  readonly changeS: number;
  readonly minutesTolerance: number;
  readonly circuitMaxEquipmentItems: number;
  readonly circuitMaxSetupS: number;
  readonly rideOpensMinS: number;
  readonly rideClosesMinS: number;
  readonly rideStandingMaxCadence: number;
  readonly rideMaxCadenceSpread: number;
  readonly rideMaxResistanceSpread: number;
  readonly rideMaxSprintSeconds: number;
  readonly rideMaxAllOutSeconds: number;
  readonly distanceSPerM: {
    readonly byId: Readonly<globalThis.Record<string, number>>;
    readonly byItem: Readonly<globalThis.Record<string, number>>;
    readonly byPattern: Readonly<globalThis.Record<string, number>>;
    readonly defaultPace: number;
  };
  readonly calorieS: {
    readonly byItem: Readonly<globalThis.Record<string, number>>;
    readonly defaultPace: number;
  };
};

export const DEFAULT_EQUIPMENT_COUNTS_AS: EquipmentCountsAs = {
  any_weight: ['dumbbell', 'kettlebell', 'plate', 'medicine_ball', 'slam_ball', 'sandbag'],
  bench: ['incline_bench'],
  step: ['box', 'bench'],
  foot_anchor: ['couch'],
  sliders: ['pilates_board'],
};

export function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

export function objOrEmpty(value: unknown): globalThis.Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function numOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function stripSourceKeys(value: unknown): unknown {
  if (globalThis.Array.isArray(value)) {
    return value.map((item) => stripSourceKeys(item));
  }
  if (!isRecord(value)) {
    return value;
  }
  const cleaned: globalThis.Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key.toLowerCase().endsWith('_source')) {
      continue;
    }
    cleaned[key] = stripSourceKeys(entry);
  }
  return cleaned;
}

export function findSourceKeyPaths(value: unknown, prefix = ''): ReadonlyArray<string> {
  const leaks: string[] = [];
  if (globalThis.Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      leaks.push(...findSourceKeyPaths(value[i], `${prefix}[${i}]`));
    }
    return leaks;
  }
  if (!isRecord(value)) {
    return leaks;
  }
  for (const [key, entry] of Object.entries(value)) {
    const keyPath = prefix.length > 0 ? `${prefix}.${key}` : key;
    const lower = key.toLowerCase();
    if (lower.endsWith('_source') || lower === 'sources' || lower === 'source') {
      leaks.push(keyPath);
    }
    leaks.push(...findSourceKeyPaths(entry, keyPath));
  }
  return leaks;
}

export function asStringArray(value: unknown): ReadonlyArray<string> {
  if (!globalThis.Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function asRangeTuple(value: unknown): RangeTuple | undefined {
  if (
    globalThis.Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  ) {
    return [value[0], value[1]];
  }
  return undefined;
}

export function parseTypicalDose(raw: unknown): TypicalDose {
  if (!isRecord(raw)) {
    return {};
  }
  const reps = asRangeTuple(raw['reps']);
  const holdS = asRangeTuple(raw['hold_s'] ?? raw['holdS']);
  const workS = asRangeTuple(raw['work_s'] ?? raw['workS']);
  const distanceM = asRangeTuple(raw['distance_m'] ?? raw['distanceM']);
  const calories = asRangeTuple(raw['calories']);
  return {
    ...(reps === undefined ? {} : { reps }),
    ...(holdS === undefined ? {} : { holdS }),
    ...(workS === undefined ? {} : { workS }),
    ...(distanceM === undefined ? {} : { distanceM }),
    ...(calories === undefined ? {} : { calories }),
  };
}

export function parseEquipmentOptions(
  raw: unknown,
): ReadonlyArray<ReadonlyArray<EquipmentRequirement>> {
  if (!globalThis.Array.isArray(raw)) {
    return [];
  }
  const options: ReadonlyArray<EquipmentRequirement>[] = [];
  for (const option of raw) {
    if (!globalThis.Array.isArray(option)) {
      continue;
    }
    const reqs: EquipmentRequirement[] = [];
    for (const req of option) {
      if (
        isRecord(req) &&
        typeof req['item'] === 'string' &&
        typeof req['count'] === 'number' &&
        Number.isFinite(req['count'])
      ) {
        reqs.push({ item: req['item'], count: Math.max(0, Math.round(req['count'])) });
      }
    }
    options.push(reqs);
  }
  return options;
}

export function computeUsageCount(rawUsage: unknown): number {
  if (!isRecord(rawUsage)) {
    return 0;
  }
  let total = 0;
  for (const entry of Object.values(rawUsage)) {
    if (!isRecord(entry)) {
      continue;
    }
    const { use_count: useCount, uses, segments } = entry;
    if (typeof useCount === 'number' && Number.isFinite(useCount)) {
      total += useCount;
    } else if (typeof uses === 'number' && Number.isFinite(uses)) {
      total += uses;
    } else if (typeof segments === 'number' && Number.isFinite(segments)) {
      total += segments;
    }
  }
  return total;
}

export function parseIntensityOrSkill(
  value: unknown,
  fallback: 1 | 2 | 3,
): IntensityLevel & SkillLevel {
  return value === 1 || value === 2 || value === 3 ? value : fallback;
}

export function parseCountsAs(rawBlockKinds: unknown): EquipmentCountsAs {
  if (!isRecord(rawBlockKinds) || !isRecord(rawBlockKinds['equipment_counts_as'])) {
    return DEFAULT_EQUIPMENT_COUNTS_AS;
  }
  const out: globalThis.Record<string, ReadonlyArray<string>> = {};
  for (const [key, value] of Object.entries(rawBlockKinds['equipment_counts_as'])) {
    if (key !== 'about' && globalThis.Array.isArray(value)) {
      out[key] = asStringArray(value);
    }
  }
  return Array.isReadonlyArrayNonEmpty(Object.keys(out)) ? out : DEFAULT_EQUIPMENT_COUNTS_AS;
}

function parseNumericRecord(raw: unknown): Readonly<globalThis.Record<string, number>> {
  if (!isRecord(raw)) {
    return {};
  }
  const out: globalThis.Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = value;
    }
  }
  return out;
}

export function parseBlockRules(rawBlockKinds: unknown): BlockRulesSummary {
  const root = objOrEmpty(rawBlockKinds);
  const session = objOrEmpty(root['session']);
  const timing = objOrEmpty(root['timing']);
  const kinds = objOrEmpty(root['kinds']);
  const circuit = objOrEmpty(kinds['circuit']);
  const ride = objOrEmpty(kinds['ride']);
  const rideSeg = objOrEmpty(ride['segment']);
  const rideOpens = objOrEmpty(session['ride_opens']);
  const rideCloses = objOrEmpty(session['ride_closes']);
  const distTable = objOrEmpty(timing['distance_s_per_m']);
  const calTable = objOrEmpty(timing['calorie_s']);
  const maxByType = objOrEmpty(rideSeg['max_seconds_by_type']);
  const maxByEffort = objOrEmpty(rideSeg['max_seconds_by_effort']);

  return {
    changeS: numOr(timing['change_s'], 5),
    minutesTolerance: numOr(session['minutes_tolerance'], 0.15),
    circuitMaxEquipmentItems: numOr(circuit['max_equipment_items'], 3),
    circuitMaxSetupS: numOr(circuit['max_setup_s'], 30),
    rideOpensMinS: numOr(rideOpens['min_s'], 180),
    rideClosesMinS: numOr(rideCloses['min_s'], 120),
    rideStandingMaxCadence: numOr(rideSeg['standing_max_cadence'], 100),
    rideMaxCadenceSpread: numOr(rideSeg['max_cadence_spread'], 20),
    rideMaxResistanceSpread: numOr(rideSeg['max_resistance_spread'], 15),
    rideMaxSprintSeconds: numOr(maxByType['sprint'], 90),
    rideMaxAllOutSeconds: numOr(maxByEffort['all_out'], 60),
    distanceSPerM: {
      byId: parseNumericRecord(distTable['by_id']),
      byItem: parseNumericRecord(distTable['by_item']),
      byPattern: parseNumericRecord(distTable['by_pattern']),
      defaultPace: numOr(distTable['default'], 1.5),
    },
    calorieS: {
      byItem: parseNumericRecord(calTable['by_item']),
      defaultPace: numOr(calTable['default'], 4),
    },
  };
}

export function parseTransitions(rawTransitions: unknown): PositionTransitionMap {
  if (!isRecord(rawTransitions) || !isRecord(rawTransitions['pairs'])) {
    return {};
  }
  const out: globalThis.Record<string, globalThis.Record<string, PositionTransition>> = {};
  for (const [fromPos, toMap] of Object.entries(rawTransitions['pairs'])) {
    if (!isRecord(toMap)) {
      continue;
    }
    const row: globalThis.Record<string, PositionTransition> = {};
    for (const [toPos, entry] of Object.entries(toMap)) {
      if (!isRecord(entry)) {
        continue;
      }
      row[toPos] = {
        seconds: numOr(entry['seconds'], 10),
        natural: Boolean(entry['natural']),
        basis: typeof entry['basis'] === 'string' ? entry['basis'] : 'derived',
      };
    }
    out[fromPos] = row;
  }
  return out;
}

export function parseHouseholdEquipmentDocument(rawDoc: unknown): HouseholdEquipment {
  let source: globalThis.Record<string, unknown> = {};
  if (isRecord(rawDoc) && isRecord(rawDoc['items'])) {
    source = rawDoc['items'];
  } else if (isRecord(rawDoc)) {
    source = rawDoc;
  }
  const equipment: globalThis.Record<string, EquipmentItemSpec> = {};
  for (const [itemName, entry] of Object.entries(source)) {
    if (
      !isRecord(entry) ||
      typeof entry['count'] !== 'number' ||
      !Number.isFinite(entry['count'])
    ) {
      continue;
    }
    const rawWeights = entry['weights_lb'] ?? entry['weightsLb'];
    const weightsLb = globalThis.Array.isArray(rawWeights)
      ? rawWeights.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
      : undefined;
    const note = typeof entry['note'] === 'string' ? entry['note'] : undefined;
    equipment[itemName] = {
      count: Math.max(0, Math.round(entry['count'])),
      ...(weightsLb === undefined ? {} : { weightsLb }),
      ...(note === undefined ? {} : { note }),
    };
  }
  return equipment;
}
