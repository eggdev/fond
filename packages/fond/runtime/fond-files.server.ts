import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import * as FondSchemas from '@repo/fond/runtime/fond-schemas.server';
import type {
  FondCatalogPayload,
  FondConcept,
  FondIngredient,
  FondPantrySnapshotLot,
  FondProfileSnapshot,
  FondProgram,
  FondRecipe,
} from '@repo/fond/service/catalog';
import { Clock, Effect, Schema } from 'effect';

export class FondFileError extends Schema.TaggedError<FondFileError>()('FondFileError', {
  path: Schema.String,
  reason: Schema.String,
}) {}

const WEEKDAY_BYDAY: Readonly<globalThis.Record<string, string>> = {
  monday: 'MO',
  tuesday: 'TU',
  wednesday: 'WE',
  thursday: 'TH',
  friday: 'FR',
  saturday: 'SA',
  sunday: 'SU',
};

const WEEKDAY_OFFSET: Readonly<globalThis.Record<string, number>> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

function hasFondData(dir: string): boolean {
  return existsSync(path.join(dir, 'nutrition', 'data', 'ingredients.json'));
}

function walkUpToFondRoot(startDir: string): string | null {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 12; depth += 1) {
    if (hasFondData(current)) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
  return null;
}

/** Resolves the repository root containing `nutrition/data/ingredients.json`. */
export function resolveFondDataRoot(): string | null {
  const configured = process.env['FOND_DATA_ROOT'];
  if (configured && hasFondData(configured)) {
    return path.resolve(configured);
  }
  const fromCwd = walkUpToFondRoot(process.cwd());
  if (fromCwd) {
    return fromCwd;
  }
  return walkUpToFondRoot(import.meta.dirname);
}

function readJsonFile<A>(
  filePath: string,
  schema: Schema.Codec<A, unknown>,
): Effect.Effect<A, FondFileError> {
  return Effect.try({
    try: (): unknown => JSON.parse(readFileSync(filePath, 'utf-8')),
    catch: (cause) =>
      new FondFileError({
        path: filePath,
        reason: cause instanceof Error ? cause.message : String(cause),
      }),
  }).pipe(
    Effect.flatMap((raw) =>
      Schema.decodeUnknownEffect(schema)(raw).pipe(
        Effect.mapError((cause) => new FondFileError({ path: filePath, reason: String(cause) })),
      ),
    ),
  );
}

function readJsonDirectory<A>(
  dirPath: string,
  schema: Schema.Codec<A, unknown>,
): Effect.Effect<ReadonlyArray<A>, FondFileError> {
  return Effect.gen(function* () {
    const entries = yield* Effect.try({
      try: () =>
        readdirSync(dirPath)
          .filter((name) => name.endsWith('.json'))
          .toSorted(),
      catch: (cause) =>
        new FondFileError({
          path: dirPath,
          reason: cause instanceof Error ? cause.message : String(cause),
        }),
    });
    const results: A[] = [];
    for (const fileName of entries) {
      results.push(yield* readJsonFile(path.join(dirPath, fileName), schema));
    }
    return results;
  });
}

function readOptionalJsonFile<A>(
  filePath: string,
  schema: Schema.Codec<A, unknown>,
  fallback: A,
): Effect.Effect<A, FondFileError> {
  if (!existsSync(filePath)) {
    return Effect.succeed(fallback);
  }
  return readJsonFile(filePath, schema);
}

type CachedCatalog = {
  readonly root: string;
  readonly fingerprint: string;
  readonly payload: FondCatalogPayload;
};

let catalogCache: CachedCatalog | null = null;

function statStamp(filePath: string): string {
  if (!existsSync(filePath)) {
    return `${filePath}:missing`;
  }
  const info = statSync(filePath);
  return `${filePath}:${info.mtimeMs}:${info.size}`;
}

function directoryStamps(dirPath: string): ReadonlyArray<string> {
  if (!existsSync(dirPath)) {
    return [`${dirPath}:missing`];
  }
  const dirInfo = statSync(dirPath);
  const files = readdirSync(dirPath)
    .filter((name) => name.endsWith('.json'))
    .toSorted();
  return [
    `${dirPath}:${dirInfo.mtimeMs}`,
    ...files.map((name) => statStamp(path.join(dirPath, name))),
  ];
}

function computeCatalogFingerprint(root: string): Effect.Effect<string, FondFileError> {
  return Effect.try({
    try: () =>
      [
        statStamp(path.join(root, 'nutrition', 'data', 'ingredients.json')),
        statStamp(path.join(root, 'nutrition', 'data', 'concepts.json')),
        statStamp(path.join(root, 'nutrition', 'data', 'shelf_life.json')),
        ...directoryStamps(path.join(root, 'nutrition', 'data', 'recipes')),
        ...directoryStamps(path.join(root, 'fitness', 'programs')),
        statStamp(path.join(root, 'nutrition', 'kitchen', 'pantry.json')),
        statStamp(path.join(root, 'blueprint', 'data', 'profiles.json')),
      ].join('|'),
    catch: (cause) =>
      new FondFileError({
        path: root,
        reason: cause instanceof Error ? cause.message : String(cause),
      }),
  });
}

/** Loads Fond's real ingredients, concepts, recipes, programs, shelf life, pantry and profiles snapshots. */
export function loadFondCatalog(): Effect.Effect<FondCatalogPayload, FondFileError> {
  return Effect.gen(function* () {
    const root = resolveFondDataRoot();
    if (!root) {
      return yield* new FondFileError({
        path: process.cwd(),
        reason:
          'Could not locate nutrition/data/ingredients.json from FOND_DATA_ROOT or repo root.',
      });
    }

    const fingerprint = yield* computeCatalogFingerprint(root);
    if (
      catalogCache !== null &&
      catalogCache.root === root &&
      catalogCache.fingerprint === fingerprint
    ) {
      return catalogCache.payload;
    }

    const ingredientsDoc = yield* readJsonFile(
      path.join(root, 'nutrition', 'data', 'ingredients.json'),
      FondSchemas.IngredientsDocSchema,
    );
    const conceptsDoc = yield* readJsonFile(
      path.join(root, 'nutrition', 'data', 'concepts.json'),
      FondSchemas.ConceptsDocSchema,
    );
    const shelfLife = yield* readOptionalJsonFile(
      path.join(root, 'nutrition', 'data', 'shelf_life.json'),
      FondSchemas.ShelfLifeSchema,
      {},
    );
    const recipes: ReadonlyArray<FondRecipe> = yield* readJsonDirectory(
      path.join(root, 'nutrition', 'data', 'recipes'),
      FondSchemas.RecipeSchema,
    );
    const programs: ReadonlyArray<FondProgram> = yield* readJsonDirectory(
      path.join(root, 'fitness', 'programs'),
      FondSchemas.ProgramSchema,
    );
    const pantryDoc = yield* readOptionalJsonFile(
      path.join(root, 'nutrition', 'kitchen', 'pantry.json'),
      FondSchemas.PantryDocSchema,
      { lots: [] },
    );
    const profilesDoc = yield* readOptionalJsonFile(
      path.join(root, 'blueprint', 'data', 'profiles.json'),
      FondSchemas.ProfilesDocSchema,
      { profiles: [] },
    );

    const ingredients: ReadonlyArray<FondIngredient> = ingredientsDoc.ingredients;
    const concepts: ReadonlyArray<FondConcept> = conceptsDoc.concepts;
    const pantrySnapshot: ReadonlyArray<FondPantrySnapshotLot> = pantryDoc.lots;
    const profilesSnapshot: ReadonlyArray<FondProfileSnapshot> = profilesDoc.profiles;

    const payload: FondCatalogPayload = {
      ingredients,
      concepts,
      recipes,
      programs,
      shelfLife,
      pantrySnapshot,
      profilesSnapshot,
    };
    catalogCache = { root, fingerprint, payload };
    return payload;
  });
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');
}

function formatIcsDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function currentWeekMondayUtc(nowMs: number): Date {
  const now = new Date(nowMs);
  const utcDay = now.getUTCDay();
  const daysSinceMonday = utcDay === 0 ? 6 : utcDay - 1;
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday),
  );
}

function buildCalendarFromCatalog(catalog: FondCatalogPayload, nowMs: number): string {
  const programById = new Map(catalog.programs.map((program) => [program.id, program]));
  const monday = currentWeekMondayUtc(nowMs);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  const mondayDate = formatIcsDate(monday);
  const sundayDate = formatIcsDate(sunday);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fond//Household Blueprint//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Fond Blueprint',
  ];

  const profiles =
    catalog.profilesSnapshot.length > 0
      ? catalog.profilesSnapshot
      : catalog.programs.map((program) => ({
          id: program.id,
          name: program.name,
          fitness: { program_id: program.id },
        }));

  for (const profile of profiles) {
    const program = programById.get(profile.fitness.program_id);
    if (!program) {
      continue;
    }
    for (const [weekday, dayKey] of Object.entries(program.schedule)) {
      if (dayKey === 'rest') {
        continue;
      }
      const day = program.days[dayKey];
      const byDay = WEEKDAY_BYDAY[weekday.toLowerCase()];
      const offset = WEEKDAY_OFFSET[weekday.toLowerCase()] ?? 0;
      if (!day || !byDay) {
        continue;
      }
      const start = new Date(monday.getTime() + offset * 86_400_000);
      const startDate = formatIcsDate(start);
      const uid = `fond-${profile.id}-${program.id}-${day.id}@fond.local`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${startDate}T070000Z`,
        `DTSTART;VALUE=DATE:${startDate}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
        `SUMMARY:${escapeIcsText(`${profile.name}: ${day.name}`)}`,
        `DESCRIPTION:${escapeIcsText(`${program.name} (${day.kind})`)}`,
        'END:VEVENT',
      );
    }
  }

  lines.push(
    'BEGIN:VEVENT',
    'UID:fond-weekly-meal-ballot@fond.local',
    `DTSTAMP:${mondayDate}T070000Z`,
    `DTSTART;VALUE=DATE:${sundayDate}`,
    'RRULE:FREQ=WEEKLY;BYDAY=SU',
    'SUMMARY:Fond: Weekly Meal Ballot & Grocery Prep',
    `DESCRIPTION:${escapeIcsText(`Vote on weekly meals from ${catalog.recipes.length} Fond recipes and review pantry lots.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  );
  return lines.join('\r\n');
}

/** Reads `blueprint/data/calendar.ics` if present, or generates a valid VCALENDAR feed from Fond programs. */
export function loadFondCalendarIcs(): Effect.Effect<string, FondFileError> {
  return Effect.gen(function* () {
    const root = resolveFondDataRoot();
    if (!root) {
      return yield* new FondFileError({
        path: process.cwd(),
        reason: 'Could not locate Fond data root for calendar feed.',
      });
    }
    const calendarPath = path.join(root, 'blueprint', 'data', 'calendar.ics');
    if (existsSync(calendarPath)) {
      return yield* Effect.try({
        try: () => readFileSync(calendarPath, 'utf-8'),
        catch: (cause) =>
          new FondFileError({
            path: calendarPath,
            reason: cause instanceof Error ? cause.message : String(cause),
          }),
      });
    }
    const catalog = yield* loadFondCatalog();
    const nowMs = yield* Clock.currentTimeMillis;
    return buildCalendarFromCatalog(catalog, nowMs);
  });
}
