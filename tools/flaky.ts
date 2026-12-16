import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The flaky-test quarantine registry, `tools/flaky-tests.json`. The blocking
 * test runs leave each entry out, and `tools/run-quarantined.ts` runs them on
 * their own. See docs/contributing/testing.md#flaky-tests.
 */
export const registryFile = 'tools/flaky-tests.json';

export type FlakyTest = {
  readonly file: string;
  readonly name: string;
  readonly issue: string;
  /** The first day of the quarantine. It never moves, so a quarantine cannot be renewed. */
  readonly since: string;
  readonly until: string;
  readonly reason: string;
};

/** A flaky test that was deleted because its cause was not found in its quarantine. */
export type RemovedTest = {
  readonly file: string;
  readonly name: string;
  readonly removed: string;
  readonly reason: string;
  readonly issue: string;
};

export type Registry = { readonly tests: FlakyTest[]; readonly removed: RemovedTest[] };

/** The registry in `text`, the contents of the registry file. A list that is not there is empty. */
export function parseRegistry(text: string): Registry {
  const data = JSON.parse(text) as { tests?: FlakyTest[]; removed?: RemovedTest[] };
  return {
    tests: Array.isArray(data.tests) ? data.tests : [],
    removed: Array.isArray(data.removed) ? data.removed : [],
  };
}

/** The registry at `root`. A repository without the file has empty lists. */
export function registry(root: string): Registry {
  let text: string;
  try {
    text = readFileSync(path.join(root, registryFile), 'utf-8');
  } catch {
    return { tests: [], removed: [] };
  }
  return parseRegistry(text);
}

/** The quarantine entries of the registry at `root`. */
export const quarantined = (root: string): FlakyTest[] => registry(root).tests;

/** A web journey file, whose `snap` names may be quarantined too. */
export const journeyFile = /(?:^|\/)journeys\/[^/]+\.pw\.ts$/u;

/**
 * A journey screenshot, quarantined by its `snap` name. `snap` in
 * `packages/journeys` reads these entries itself, because a package may not
 * import `tools/`.
 */
const isSnap = (test: FlakyTest) => journeyFile.test(test.file);

/** The quarantined `bun test` tests, which the test runs leave out. */
export const bunTests = (tests: ReadonlyArray<FlakyTest>) => tests.filter((test) => !isSnap(test));

/** `text` with each regular expression character escaped. */
export const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/**
 * A `bun test -t` pattern that matches every test except the quarantined ones.
 * Bun matches the full name, with any describe names first, so the pattern
 * allows a prefix before each quarantined name.
 */
export function excludePattern(tests: ReadonlyArray<FlakyTest>): string | null {
  if (tests.length === 0) {
    return null;
  }
  return `^(?!(?:.* )?(?:${tests.map((test) => escape(test.name)).join('|')})$)`;
}

/** The `bun test -t` pattern that matches one quarantined test. */
export const onlyPattern = (test: FlakyTest) => `^(?:.* )?${escape(test.name)}$`;
