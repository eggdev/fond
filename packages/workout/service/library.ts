import * as LibraryParse from '@repo/workout/service/library-parse';
import type {
  BlockRulesSummary,
  EquipmentCountsAs,
  PositionTransitionMap,
} from '@repo/workout/service/library-parse';
import { SourceLeakError } from '@repo/workout/types/source-leak-error';
import * as WorkoutTypes from '@repo/workout/types/workout';
import type {
  AnimationStatus,
  BodyPosition,
  ConfidenceLevel,
  DoseMode,
  ExerciseFit,
  ExerciseKind,
  ImpactLevel,
  Region,
  SanitizedExercise,
  SideMode,
} from '@repo/workout/types/workout';
import { LibraryLoadError } from '@repo/workout/types/workout-errors';
import { Array, Effect, Schema } from 'effect';

export type SanitizedLibrary = {
  readonly exercises: ReadonlyArray<SanitizedExercise>;
  readonly byId: ReadonlyMap<string, SanitizedExercise>;
  readonly countsAs: EquipmentCountsAs;
  readonly transitions: PositionTransitionMap;
  readonly blockRules: BlockRulesSummary;
};

const isExerciseKind = Schema.is(WorkoutTypes.ExerciseKindSchema);
const isRegion = Schema.is(WorkoutTypes.RegionSchema);
const isExerciseFit = Schema.is(WorkoutTypes.ExerciseFitSchema);
const isBodyPosition = Schema.is(WorkoutTypes.BodyPositionSchema);
const isSideMode = Schema.is(WorkoutTypes.SideModeSchema);
const isDoseMode = Schema.is(WorkoutTypes.DoseModeSchema);
const isImpactLevel = Schema.is(WorkoutTypes.ImpactLevelSchema);
const isConfidenceLevel = Schema.is(WorkoutTypes.ConfidenceLevelSchema);
const isAnimationStatus = Schema.is(WorkoutTypes.AnimationStatusSchema);

function parseExerciseAnimation(stripped: globalThis.Record<string, unknown>): {
  readonly status: AnimationStatus;
  readonly motionId: string | null;
} {
  const rawAnim = LibraryParse.objOrEmpty(stripped['animation']);
  const status: AnimationStatus = isAnimationStatus(rawAnim['status']) ? rawAnim['status'] : 'none';
  const rawMotionId = rawAnim['motion_id'] ?? rawAnim['motionId'];
  const motionId = typeof rawMotionId === 'string' && rawMotionId.length > 0 ? rawMotionId : null;
  return { status, motionId };
}

function parseExerciseDosing(stripped: globalThis.Record<string, unknown>): {
  readonly sideMode: SideMode;
  readonly doseModes: ReadonlyArray<DoseMode>;
  readonly defaultMode: DoseMode;
  readonly repS: number | null;
} {
  const rawSideMode = stripped['side_mode'] ?? stripped['sideMode'];
  const sideMode: SideMode = isSideMode(rawSideMode) ? rawSideMode : 'both';
  const parsedModes: DoseMode[] = LibraryParse.asStringArray(
    stripped['dose_modes'] ?? stripped['doseModes'],
  ).filter(isDoseMode);
  const rawDefaultMode = stripped['default_mode'] ?? stripped['defaultMode'];
  const defaultMode: DoseMode = isDoseMode(rawDefaultMode)
    ? rawDefaultMode
    : (parsedModes[0] ?? 'reps');
  const rawRepS = stripped['rep_s'] ?? stripped['repS'];
  const repS = typeof rawRepS === 'number' && Number.isFinite(rawRepS) ? rawRepS : null;
  return {
    sideMode,
    doseModes: Array.isReadonlyArrayNonEmpty(parsedModes) ? parsedModes : [defaultMode],
    defaultMode,
    repS,
  };
}

function projectSanitizedExercise(
  id: string,
  name: string,
  stripped: globalThis.Record<string, unknown>,
): SanitizedExercise {
  const kind: ExerciseKind = isExerciseKind(stripped['kind']) ? stripped['kind'] : 'strength';
  const region: Region = isRegion(stripped['region']) ? stripped['region'] : 'full';
  const fits: ExerciseFit[] = LibraryParse.asStringArray(stripped['fits']).filter(isExerciseFit);
  const position: BodyPosition = isBodyPosition(stripped['position'])
    ? stripped['position']
    : 'standing';
  const rawEndPos = stripped['end_position'] ?? stripped['endPosition'];
  const endPosition: BodyPosition = isBodyPosition(rawEndPos) ? rawEndPos : position;
  const dosing = parseExerciseDosing(stripped);
  const rawTargets = LibraryParse.objOrEmpty(stripped['targets']);
  const setupS = LibraryParse.numOr(stripped['setup_s'] ?? stripped['setupS'], 0);
  const impact: ImpactLevel = isImpactLevel(stripped['impact']) ? stripped['impact'] : 'none';
  const confidence: ConfidenceLevel = isConfidenceLevel(stripped['confidence'])
    ? stripped['confidence']
    : 'medium';
  const usageCount =
    typeof stripped['usageCount'] === 'number' && Number.isFinite(stripped['usageCount'])
      ? stripped['usageCount']
      : LibraryParse.computeUsageCount(stripped['usage']);

  return {
    id,
    name,
    kind,
    patterns: LibraryParse.asStringArray(stripped['patterns']),
    targets: {
      primary: LibraryParse.asStringArray(rawTargets['primary']),
      secondary: LibraryParse.asStringArray(rawTargets['secondary']),
    },
    region,
    fits,
    position,
    endPosition,
    sideMode: dosing.sideMode,
    doseModes: dosing.doseModes,
    defaultMode: dosing.defaultMode,
    typical: LibraryParse.parseTypicalDose(stripped['typical']),
    repS: dosing.repS,
    setupS,
    loadable: Boolean(stripped['loadable']),
    equipment: LibraryParse.parseEquipmentOptions(stripped['equipment']),
    substitutes: LibraryParse.asStringArray(stripped['substitutes']),
    related: LibraryParse.asStringArray(stripped['related']),
    intensity: LibraryParse.parseIntensityOrSkill(stripped['intensity'], 2),
    impact,
    skill: LibraryParse.parseIntensityOrSkill(stripped['skill'], 1),
    description: typeof stripped['description'] === 'string' ? stripped['description'] : '',
    cues: LibraryParse.asStringArray(stripped['cues']),
    animation: parseExerciseAnimation(stripped),
    confidence,
    usageCount,
  };
}

export function sanitizeExercise(
  raw: unknown,
): Effect.Effect<SanitizedExercise, SourceLeakError | LibraryLoadError> {
  return Effect.gen(function* () {
    const stripped = LibraryParse.stripSourceKeys(raw);
    if (!LibraryParse.isRecord(stripped)) {
      return yield* Effect.fail(
        new LibraryLoadError({
          path: 'exercises.sanitized.json',
          message: 'Raw exercise entry must be an object.',
        }),
      );
    }

    const { id, name } = stripped;
    if (
      typeof id !== 'string' ||
      id.length === 0 ||
      typeof name !== 'string' ||
      name.length === 0
    ) {
      return yield* Effect.fail(
        new LibraryLoadError({
          path: 'exercises.sanitized.json',
          message: 'Raw exercise is missing required string id or name.',
        }),
      );
    }

    const sanitized = projectSanitizedExercise(id, name, stripped);
    const leaks = LibraryParse.findSourceKeyPaths(sanitized);
    if (Array.isReadonlyArrayNonEmpty(leaks)) {
      return yield* Effect.fail(
        new SourceLeakError({
          exerciseId: id,
          leakedPaths: leaks,
          message: `Source key leak detected in sanitized exercise '${id}': ${leaks.join(', ')}`,
        }),
      );
    }

    return sanitized;
  });
}

export function buildLibraryFromData(input: {
  readonly rawExercisesDoc: unknown;
  readonly rawBlockKinds: unknown;
  readonly rawTransitions: unknown;
}): Effect.Effect<SanitizedLibrary, LibraryLoadError | SourceLeakError> {
  return Effect.gen(function* () {
    const { rawExercisesDoc, rawBlockKinds, rawTransitions } = input;
    if (
      !LibraryParse.isRecord(rawExercisesDoc) ||
      !globalThis.Array.isArray(rawExercisesDoc['exercises'])
    ) {
      return yield* Effect.fail(
        new LibraryLoadError({
          path: 'exercises.sanitized.json',
          message: "Expected exercises document to contain an 'exercises' array.",
        }),
      );
    }

    const sanitizedList: SanitizedExercise[] = [];
    const byId = new Map<string, SanitizedExercise>();
    for (const rawEntry of rawExercisesDoc['exercises']) {
      const clean = yield* sanitizeExercise(rawEntry);
      sanitizedList.push(clean);
      byId.set(clean.id, clean);
    }

    return {
      exercises: sanitizedList,
      byId,
      countsAs: LibraryParse.parseCountsAs(rawBlockKinds),
      transitions: LibraryParse.parseTransitions(rawTransitions),
      blockRules: LibraryParse.parseBlockRules(rawBlockKinds),
    };
  });
}
