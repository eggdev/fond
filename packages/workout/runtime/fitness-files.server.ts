import { BunFileSystem } from '@effect/platform-bun';
import * as Library from '@repo/workout/service/library';
import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryParse from '@repo/workout/service/library-parse';
import { InvalidMotionIdError } from '@repo/workout/types/invalid-motion-id-error';
import { MotionNotFoundError } from '@repo/workout/types/motion-not-found-error';
import type { SourceLeakError } from '@repo/workout/types/source-leak-error';
import type { HouseholdEquipment } from '@repo/workout/types/workout';
import { LibraryLoadError } from '@repo/workout/types/workout-errors';
import { Effect, FileSystem } from 'effect';

const MOTION_SLUG_RE = /^[a-z0-9-]+$/u;

export type LoadedFitnessCatalog = {
  readonly library: SanitizedLibrary;
  readonly defaultEquipment: HouseholdEquipment;
  readonly blockKinds: unknown;
  readonly positionTransitions: unknown;
  readonly basePoses: unknown;
};

let cachedCatalog: LoadedFitnessCatalog | null = null;

function fitnessDataDir(): string {
  return decodeURIComponent(new URL('../../../data/fitness', import.meta.url).pathname);
}

function readJsonFile(
  filePath: string,
): Effect.Effect<unknown, LibraryLoadError, FileSystem.FileSystem> {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const rawText = yield* fs.readFileString(filePath).pipe(
      Effect.mapError(
        (cause) =>
          new LibraryLoadError({
            path: filePath,
            message: `Could not read ${filePath}: ${String(cause)}`,
          }),
      ),
    );
    return yield* Effect.try({
      try: (): unknown => JSON.parse(rawText),
      catch: (cause) =>
        new LibraryLoadError({
          path: filePath,
          message: `Invalid JSON in ${filePath}: ${String(cause)}`,
        }),
    });
  });
}

export function loadFitnessCatalog(): Effect.Effect<
  LoadedFitnessCatalog,
  LibraryLoadError | SourceLeakError
> {
  if (cachedCatalog !== null) {
    return Effect.succeed(cachedCatalog);
  }
  const dir = fitnessDataDir();
  return Effect.gen(function* () {
    const [rawExercisesDoc, rawBlockKinds, rawTransitions, rawEquipment, rawBasePoses] =
      yield* Effect.all([
        readJsonFile(`${dir}/exercises.sanitized.json`),
        readJsonFile(`${dir}/block_kinds.json`),
        readJsonFile(`${dir}/position_transitions.json`),
        readJsonFile(`${dir}/equipment.json`),
        readJsonFile(`${dir}/base_poses.json`),
      ]);

    const library = yield* Library.buildLibraryFromData({
      rawExercisesDoc,
      rawBlockKinds,
      rawTransitions,
    });
    const defaultEquipment = LibraryParse.parseHouseholdEquipmentDocument(rawEquipment);
    const loaded: LoadedFitnessCatalog = {
      library,
      defaultEquipment,
      blockKinds: LibraryParse.stripSourceKeys(rawBlockKinds),
      positionTransitions: LibraryParse.stripSourceKeys(rawTransitions),
      basePoses: LibraryParse.stripSourceKeys(rawBasePoses),
    };
    cachedCatalog = loaded;
    return loaded;
  }).pipe(Effect.provide(BunFileSystem.layer));
}

export function loadMotionById(
  rawId: string,
): Effect.Effect<unknown, InvalidMotionIdError | MotionNotFoundError | LibraryLoadError> {
  if (!MOTION_SLUG_RE.test(rawId)) {
    return Effect.fail(
      new InvalidMotionIdError({
        motionId: rawId,
        message: 'Motion id must be a lowercase kebab-case slug matching /^[a-z0-9-]+$/.',
      }),
    );
  }
  const filePath = `${fitnessDataDir()}/motions/${rawId}.json`;
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const exists = yield* fs.exists(filePath).pipe(
      Effect.mapError(
        (cause) =>
          new LibraryLoadError({
            path: filePath,
            message: `Could not check ${filePath}: ${String(cause)}`,
          }),
      ),
    );
    if (!exists) {
      return yield* Effect.fail(
        new MotionNotFoundError({
          motionId: rawId,
          message: `Motion '${rawId}' was not found.`,
        }),
      );
    }
    const raw = yield* readJsonFile(filePath);
    return LibraryParse.stripSourceKeys(raw);
  }).pipe(Effect.provide(BunFileSystem.layer));
}
