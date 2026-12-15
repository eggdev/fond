import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * `sprig` in clutch.yaml. With Sprig, an agent lands a verified change on the
 * default branch with `bun run pr land`, and the promoter (tools/sprig/)
 * verifies the default branch after the landing, releases and deploys it.
 * apps/cli/src/clutch-config/schema.ts validates the same keys.
 */

/** The highest risk tier that `pr land` pushes straight to the default branch, lowest reach first. */
const landTiers = ['off', 'low', 'medium'] as const;
export type LandTier = (typeof landTiers)[number];

export type SprigConfig = {
  /** The highest risk tier that `pr land` pushes. `off` when the block is absent. */
  land: LandTier;
  /** The branch on origin that the promoter moves to the newest verified commit. */
  verified: string;
  /** The command that `pr land` runs on the merged tree before the push. */
  check: string[];
  /**
   * The status checks that verify a commit of the default branch, beside its
   * required checks: the checks that run only after the merge, such as
   * journeys. The promoter judges each commit on both.
   */
  mainChecks: string[];
};

/** The check before a landing when clutch.yaml names none: the repository's canonical check. */
const defaultCheck = ['mise', 'exec', '--', 'bun', 'run', 'validate'];

/** Whether `value` is a list of one or more strings. */
const words = (value: unknown) =>
  Array.isArray(value) && value.length > 0 && value.every((part) => typeof part === 'string');

/** `sprig` of clutch.yaml text. Without the block, `land` is `off`. */
export function parseSprig(text: string | undefined): SprigConfig {
  const config = (text ? Bun.YAML.parse(text) : {}) as Record<string, unknown> | null;
  const sprig = (config?.['sprig'] ?? {}) as {
    land?: unknown;
    verified?: unknown;
    check?: unknown;
    main_checks?: unknown;
  };
  const land = sprig.land ?? 'off';
  if (!(landTiers as ReadonlyArray<unknown>).includes(land)) {
    throw new Error(`clutch.yaml: sprig.land must be one of ${landTiers.join(', ')}.`);
  }
  const { check, verified, main_checks: mainChecks } = sprig;
  if (check !== undefined && !words(check)) {
    throw new Error('clutch.yaml: sprig.check must be a list of command words.');
  }
  if (mainChecks !== undefined && !words(mainChecks)) {
    throw new Error('clutch.yaml: sprig.main_checks must be a list of status check names.');
  }
  return {
    land: land as LandTier,
    verified: typeof verified === 'string' && verified ? verified : 'verified',
    check: check === undefined ? defaultCheck : (check as string[]),
    mainChecks: mainChecks === undefined ? [] : (mainChecks as string[]),
  };
}

/**
 * `sprig` of the default branch's clutch.yaml, as `git show` reads it after a
 * fetch, so a branch cannot change the settings that judge it.
 */
export async function trunkSprig(run: Run, trunk: string) {
  await Github.must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
  const shown = await run(['git', 'show', `origin/${trunk}:clutch.yaml`]);
  return parseSprig(shown.ok ? shown.out : undefined);
}

/** Whether `tier`, a risk tier of `clutch risk`, is within the reach of `land`. */
export function landable(land: LandTier, tier: string) {
  // off reaches nothing, low reaches low, and medium reaches low and medium.
  const reach: ReadonlyArray<string> = landTiers.slice(1, landTiers.indexOf(land) + 1);
  return reach.includes(tier);
}
