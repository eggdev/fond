import * as SprigConfig from '@tools/github/sprig-config';

/**
 * The `sprig:` block of clutch.yaml. With Sprig on, agents land changes on
 * the default branch, and the promoter verifies them after the landing. See
 * docs/contributing/operations/sprig.md.
 */
export type Sprig = {
  /** The highest risk tier that may land: `low` or `medium`. */
  land: 'low' | 'medium';
  /** The branch on origin that the promoter moves to each verified commit. */
  verified: string;
  /** The checks beside the required ones that verify a commit, such as journeys. */
  mainChecks: string[];
};

/**
 * The Sprig settings in the text of a clutch.yaml, or null when Sprig is off:
 * no file, no `sprig:` block, or `land: off`. It reads the block with the
 * parser of `pr land` and `pr merge`, so they never disagree; a bad value
 * throws.
 */
export function sprigOf(text: string | null): Sprig | null {
  const { land, verified, mainChecks } = SprigConfig.parseSprig(text ?? undefined);
  return land === 'off' ? null : { land, verified, mainChecks };
}
