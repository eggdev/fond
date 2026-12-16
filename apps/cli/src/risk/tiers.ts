import { Effect, Result, Schema } from 'effect';

import { schemaErrors } from '@/schema-errors';

/** The risk tiers, lowest first. A higher tier needs more human review before a merge. */
const tiers = ['low', 'medium', 'high', 'one-way-door'] as const;

export type Tier = (typeof tiers)[number];

/**
 * One rule of `.clutch/risk.yaml`. `guardrails` names a JSON file whose
 * `patterns` join `paths`. A file that matches `except` does not match the rule.
 * With `lines`, a file matches only when one of its added or removed lines
 * matches one of these regular expressions, such as a workflow's `permissions:`.
 */
type Rule = {
  tier: Tier;
  paths: string[];
  except: string[];
  guardrails?: string;
  lines?: string[];
  /** The journeys that prove these paths. When each exists, the rule holds nothing. */
  journeys?: string[];
};

export type RiskConfig = { unmatched: Tier; rules: Rule[] };

/** The tier of one changed file, and the pattern that gave it. No pattern means `unmatched`. */
export type FileTier = { path: string; tier: Tier; pattern?: string };

/** A problem in `.clutch/risk.yaml`, at a dotted YAML path such as `rules.0.tier`. */
export type RiskError = { path: string; message: string };

function isRegex(value: string) {
  if (!value) {
    return false;
  }
  try {
    return new RegExp(value, 'u') instanceof RegExp;
  } catch {
    return false;
  }
}

const globList = Schema.Array(Schema.String).pipe(
  Schema.withDecodingDefaultKey(Effect.sync(() => [])),
);
const Input = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  unmatched: Schema.Literals(tiers),
  rules: Schema.Array(
    Schema.Struct({
      tier: Schema.Literals(tiers),
      paths: globList,
      except: globList,
      guardrails: Schema.optional(Schema.String.check(Schema.isMinLength(1))),
      lines: Schema.optional(
        Schema.Array(Schema.String).check(
          Schema.makeFilter(
            (values) =>
              (values.length > 0 && values.every(isRegex)) ||
              'Expected a list of regular expressions.',
          ),
        ),
      ),
      journeys: Schema.optional(Schema.Array(Schema.String).check(Schema.isMinLength(1))),
    }),
  ).check(Schema.isMinLength(1)),
});

/** Checks parsed `.clutch/risk.yaml` data. Returns the typed config only when there is no error. */
export function validateRiskConfig(data: unknown): {
  config?: RiskConfig;
  errors: RiskError[];
} {
  const decoded = Schema.decodeUnknownResult(Input, { errors: 'all', onExcessProperty: 'error' })(
    data,
  );
  if (Result.isFailure(decoded)) {
    return { errors: schemaErrors(decoded.failure, '', true) };
  }
  const { schemaVersion: _version, ...config } = decoded.success;
  // The command expands guardrail paths in place; decoded arrays are not frozen.
  return { config: config as RiskConfig, errors: [] };
}

const rank = (tier: Tier) => tiers.indexOf(tier);

/** The higher of two tiers. */
const higher = (a: Tier, b: Tier) => (rank(a) >= rank(b) ? a : b);

/**
 * Gives each file the highest tier of the rules whose globs match it. A file
 * that no rule matches gets `unmatched`. `rules` must already hold the
 * guardrail patterns in their `paths`. `changed` holds the added and removed
 * lines of each file, for the rules with `lines`. A file it does not hold
 * matches such a rule, so a missing diff never lowers a tier.
 */
export function classify(
  config: RiskConfig,
  files: string[],
  changed = new Map<string, string[]>(),
): FileTier[] {
  const globs = config.rules.flatMap((rule) => {
    const except = rule.except.map((pattern) => new Bun.Glob(pattern));
    const lines = rule.lines?.map((source) => new RegExp(source, 'iu'));
    return rule.paths.map((pattern) => ({
      tier: rule.tier,
      pattern,
      glob: new Bun.Glob(pattern),
      except,
      lines,
    }));
  });
  const linesMatch = (file: string, lines: RegExp[] | undefined) => {
    const diff = changed.get(file);
    return !lines || !diff || diff.some((line) => lines.some((regex) => regex.test(line)));
  };
  return files.map((file) => {
    let found: FileTier | undefined;
    for (const { tier, pattern, glob, except, lines } of globs) {
      if (
        (!found || rank(tier) > rank(found.tier)) &&
        glob.match(file) &&
        !except.some((skip) => skip.match(file)) &&
        linesMatch(file, lines)
      ) {
        found = { path: file, tier, pattern };
      }
    }
    return found ?? { path: file, tier: config.unmatched };
  });
}

/** Whether a rule reads changed lines, so `clutch risk` needs the diff of `file`. */
export function needsLines(config: RiskConfig, file: string) {
  return config.rules.some(
    (rule) => rule.lines && rule.paths.some((pattern) => new Bun.Glob(pattern).match(file)),
  );
}

/** The tier of a change: the highest tier of its files. A change with no file is `low`. */
export function changeTier(files: FileTier[]) {
  let tier: Tier = 'low';
  for (const file of files) {
    tier = higher(tier, file.tier);
  }
  return tier;
}

/** The rules that still hold their paths: a rule with `journeys` stops when each one exists. */
export function heldRules<T extends { journeys?: string[] }>(
  rules: T[],
  present: ReadonlySet<string>,
) {
  return rules.filter((rule) => !rule.journeys?.every((name) => present.has(name)));
}
