import * as Catalog from '@repo/journeys/types/catalog';
import { Effect, Result, Schema, SchemaGetter } from 'effect';

import * as CoreJourneys from '@/clutch-config/core-journeys';
import * as Intake from '@/clutch-config/intake';
import { schemaErrors } from '@/schema-errors';

const { optional } = Schema;
const string = Schema.String;
const text = string.check(Schema.isPattern(/\S/u));
const strings = Schema.Array(string);
const positive = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
const repo = string.check(Schema.isPattern(/^[\w.-]+\/[\w.-]+$/u));
const status = Schema.Literals(['adopted', 'waived', 'n/a']);
const Capability = Schema.Struct({
  status,
  reason: optional(string),
  issue: optional(string.check(Schema.isPattern(/^CL-\d{3}[a-z]?$/u))),
  until: optional(
    string.check(
      Schema.makeFilter((value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
          return 'Expected an ISO date.';
        }
        const date = new Date(`${value}T00:00:00Z`);
        return (
          (Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)) ||
          'Expected a valid ISO date.'
        );
      }),
    ),
  ),
}).check(
  Schema.makeFilter(
    (value) =>
      value.status === 'adopted' ||
      (typeof value.reason === 'string' && value.reason.trim().length > 0) || [
        { path: ['reason'], issue: 'A waived or inapplicable capability needs a reason.' },
      ],
  ),
);
const ShortCapability = status.pipe(
  Schema.decodeTo(Capability, {
    decode: SchemaGetter.transform((value) => ({ status: value })),
    encode: SchemaGetter.transform((value) => value.status),
  }),
);
const Input = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  project: text,
  template: Schema.Struct({
    repo,
  }),
  capabilities: Schema.Record(
    string.check(Schema.isPattern(/^[a-z][a-z0-9_]*$/u)),
    Schema.Union([ShortCapability, Capability]),
  ),
  worktree: optional(
    Schema.Struct({
      root: string.check(Schema.isMinLength(1)),
      copy: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
      setup: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
      check: optional(text),
    }),
  ),
  automerge: optional(
    Schema.Struct({
      mode: Schema.Literals(['off', 'dry-run', 'on']),
      step: optional(Schema.Literals(['bots', 'low', 'medium'])),
      owner: optional(string.check(Schema.isPattern(/^[a-z\d](?:[a-z\d-]{0,38})$/iu))),
    }),
  ),
  // Read by tools/github/sprig-config.ts and the promoter in tools/sprig/. Without it, land is off.
  sprig: optional(
    Schema.Struct({
      land: optional(Schema.Literals(['off', 'low', 'medium'])),
      verified: optional(string.check(Schema.isPattern(/^[\w./-]+$/u))),
      check: optional(Schema.Array(text).check(Schema.isMinLength(1))),
      main_checks: optional(Schema.Array(text).check(Schema.isMinLength(1))),
    }),
  ),
  autoRevert: optional(
    Schema.Struct({
      watch: Schema.Array(
        text.pipe(
          Schema.decodeTo(string, {
            decode: SchemaGetter.transform((value) => value.trim()),
            encode: SchemaGetter.transform((value) => value),
          }),
        ),
      ).pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
    }),
  ),
  deploy: optional(
    Schema.Struct({
      command: strings.check(Schema.isMinLength(1)),
      url: string.check(Schema.isPattern(/^https:\/\//u)),
      revision: optional(string.check(Schema.isPattern(/^https:\/\//u))),
      verify: optional(strings.check(Schema.isMinLength(1))),
      waitSeconds: optional(positive),
    }),
  ),
  pr: optional(Schema.Struct({ branchPrefix: string.check(Schema.isPattern(/^[\w./-]+$/u)) })),
  tickets: optional(Schema.Struct({ prefix: string.check(Schema.isPattern(/^[A-Z][A-Z0-9]*$/u)) })),
  fleet: optional(
    Schema.Array(Schema.Struct({ repo, ref: string.check(Schema.isPattern(/^[\w./-]+$/u)) })),
  ),
  sast: optional(Schema.Literals(['auto', 'codeql', 'semgrep'])),
  // Legacy keys kept optional and ignored so older clutch.yaml files stay valid.
  agent_review: optional(Schema.Unknown),
  verification: optional(Schema.Struct({ gate: Schema.Literals(['off', 'observe', 'enforce']) })),
  screens: optional(
    Schema.Struct({
      gate: optional(Schema.Literals(['off', 'observe', 'enforce'])),
      paths: optional(Schema.Array(text)),
      exclude: optional(Schema.Array(text)),
    }),
  ),
  proposals: optional(
    Schema.Struct({ gate: optional(Schema.Literals(['off', 'observe', 'enforce'])) }),
  ),
  bundle: optional(Schema.Struct({ max_modules: positive })),
  pr_size: optional(
    Schema.Struct({
      warn: positive.pipe(Schema.withDecodingDefaultKey(Effect.succeed(300))),
      // Legacy keys kept optional so downstream clutch.yaml files stay valid; check-scope does not cap PR size.
      max: optional(positive),
      exceptions: optional(
        Schema.Array(
          Schema.Struct({ repository: repo, pr: positive, max: positive, reason: text }),
        ),
      ),
      path_limits: optional(
        Schema.Array(
          Schema.Struct({
            max: positive,
            paths: Schema.Array(text).check(Schema.isMinLength(1)),
            reason: text,
          }),
        ),
      ),
      exclude: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
    }),
  ),
  coreJourneys: optional(
    Schema.Record(Schema.Literals(Catalog.coreJourneys), CoreJourneys.CoreDecisionSchema),
  ),
  budgets: optional(CoreJourneys.BudgetsSchema),
  journeys: optional(
    Schema.Struct({
      webApp: optional(string.check(Schema.isPattern(/^apps\/[\w.-]+$/u))),
      inbox: optional(Schema.Array(text).check(Schema.isMinLength(1))),
    }).check(
      Schema.makeFilter(
        (value) =>
          value.webApp !== undefined ||
          value.inbox !== undefined ||
          'Expected a map with webApp or inbox.',
      ),
    ),
  ),
  factory: optional(
    Schema.Struct({
      root: optional(
        text.check(
          Schema.makeFilter(
            (value) =>
              (!value.startsWith('/') && !value.split(/[\\/]/u).includes('..')) ||
              'Expected a folder inside the project.',
          ),
        ),
      ),
      intake: optional(Intake.IntakeSchema),
    }),
  ),
  agentReview: optional(Schema.Unknown),
});

function normalized(input: typeof Input.Type) {
  const { agentReview: _review, agent_review: _agentReview, ...config } = input;
  return config;
}
type Mutable<T> =
  T extends ReadonlyArray<infer A>
    ? Mutable<A>[]
    : T extends object
      ? { -readonly [K in keyof T]: Mutable<T[K]> }
      : T;
export type ClutchConfig = Mutable<ReturnType<typeof normalized>>;
export type ConfigError = { path: string; message: string };

export function validateClutchConfig(data: unknown): {
  config?: ClutchConfig;
  errors: ConfigError[];
} {
  const decoded = Schema.decodeUnknownResult(Input, { errors: 'all', onExcessProperty: 'error' })(
    data,
  );
  if (Result.isSuccess(decoded)) {
    // Configuration editors mutate the decoded YAML; Schema's readonly view has no runtime freeze.
    return { config: normalized(decoded.success) as ClutchConfig, errors: [] };
  }
  return { errors: schemaErrors(decoded.failure) };
}
