import type { Fields, InputField } from '@repo/sync/contract/fields';
import type { RecordDeclaration, RecordRow } from '@repo/sync/contract/record';
import * as Seeded from '@repo/sync/testing/seeded';
import type { Random } from '@repo/sync/testing/seeded';
import { Match } from 'effect';

/**
 * The inputs that `proveClaims` runs, made from the declared fields of a
 * command or a record. A valid value fits its kind. An invalid value breaks
 * one declared limit of its kind. See https://github.com/eggdev/clutch/blob/main/docs/contributing/architecture/contract.md#claims.
 */

/**
 * The values of each plain `string` field, IDs included. They are few, so a
 * command that names a record by its ID finds a record that the run put in
 * the pool before it.
 */
export const words: ReadonlyArray<string> = ['k1', 'k2', 'k3'];

/** The seed of a run that names none. A person sets another with `CLAIMS_SEED`. */
const defaultClaimsSeed = 532;

/** The runs of each command with valid inputs, unless a test or `CLAIMS_RUNS` names another count. */
export const defaultRuns = 40;

/** The most runs that `CLAIMS_RUNS` may name. A larger count runs until the job stops it. */
const maxRuns = 1_000_000;

/** The seed of a proof: `option`, then `CLAIMS_SEED`, then `defaultClaimsSeed`. */
export function claimsSeed(option: number | undefined): number {
  const named = process.env['CLAIMS_SEED'];
  const fromEnvironment = named ? Math.trunc(Number(named)) : Number.NaN;
  return option ?? (Number.isNaN(fromEnvironment) ? defaultClaimsSeed : fromEnvironment);
}

/**
 * The run count of each command: `option`, then `CLAIMS_RUNS`, then
 * `defaultRuns`. A count that is not a whole number above zero is refused.
 */
export function claimsRuns(option: number | undefined): number {
  const named = process.env['CLAIMS_RUNS'];
  if (option !== undefined || !named) {
    return option ?? defaultRuns;
  }
  const runs = Number(named);
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > maxRuns) {
    throw new Error(
      `CLAIMS_RUNS is ${JSON.stringify(named)}. Set it to a whole number from 1 to ${maxRuns}, such as CLAIMS_RUNS=400.`,
    );
  }
  return runs;
}

/**
 * What a proof used. `proveClaims` prints it when `CLAIMS_RUNS` is set, so the
 * nightly hunt can tell that its seed and its count reached the proof.
 */
export const usedLine = (contract: string, seed: number, runs: number) =>
  `The contract ${contract} was proved with seed ${seed} and ${runs} runs of each command.`;

/** The error of a kind that no value fits. The proof reports it as a command with no valid input. */
export class NoValidInputError extends Error {
  override name = 'NoValidInputError';
}

const letters = 'abcdefghijklmnopqrstuvwxyz';

/** A text of `length` letters. */
function textOf(random: Random, length: number): string {
  let made = '';
  for (let index = 0; index < length; index += 1) {
    made += Seeded.pick(random, [...letters]);
  }
  return made;
}

/** A value of a kind with no parts, or of its `?` form. */
function plainValue(random: Random, kind: string): unknown {
  if (kind.endsWith('?') && random() < 0.3) {
    return random() < 0.5 ? null : undefined;
  }
  return Match.value(kind.replace('?', '')).pipe(
    Match.withReturnType<unknown>(),
    Match.when('string', () => Seeded.pick(random, words)),
    Match.when('number', () =>
      Seeded.pick(random, [0, -1.5, 3.25, Math.round(random() * 100_000) / 100]),
    ),
    Match.when('integer', () =>
      Seeded.pick(random, [0, 1, -7, Seeded.between(random, -1000, 1000)]),
    ),
    Match.when('boolean', () => random() < 0.5),
    Match.when('array', () => Seeded.pick(random, [[], [1, 'a']])),
    Match.when('object', () => Seeded.pick(random, [{}, { a: 1 }])),
    Match.when('json', () => Seeded.pick(random, [null, 1, 'x', { a: [1] }])),
    Match.orElse(() => {
      throw new NoValidInputError(`The kind \`${kind}\` is not a kind that a contract declares.`);
    }),
  );
}

/**
 * A value that fits the kind, made by the generator. A stamp gives no value,
 * so the object pool fills it, as it does for a screen. It throws for a
 * kind that no value fits, such as `oneOf()` with no values.
 */
function validValue(random: Random, kind: InputField): unknown {
  if (kind === 'new-id' || kind === 'now') {
    return undefined;
  }
  if (typeof kind !== 'object') {
    return plainValue(random, kind);
  }
  return Match.value(kind).pipe(
    Match.withReturnType<unknown>(),
    Match.discriminatorsExhaustive('kind')({
      string: (field) => {
        const min = field.min ?? 0;
        if (min > field.max) {
          throw new NoValidInputError(
            `No text is at least ${min} and at most ${field.max} characters.`,
          );
        }
        // The shortest and the longest length each come up, as edges break most often.
        return textOf(
          random,
          Seeded.pick(random, [min, field.max, Seeded.between(random, min, field.max)]),
        );
      },
      enum: (field) => {
        if (field.values.length === 0) {
          throw new NoValidInputError('`oneOf` names no value.');
        }
        return Seeded.pick(random, field.values);
      },
      list: (field) => {
        const count = Seeded.between(random, 0, 3);
        return globalThis.Array.from({ length: count }, () => validValue(random, field.of));
      },
      shape: (field) =>
        Object.fromEntries(
          Object.entries(field.fields)
            .map(([name, of]) => [name, validValue(random, of)])
            .filter(([, value]) => value !== undefined),
        ),
      optional: (field) => {
        if (random() < 0.3) {
          return random() < 0.5 ? null : undefined;
        }
        return validValue(random, field.of);
      },
    }),
  );
}

/** An object that fits each of the fields. A field whose value is no value is left out. */
export function validInput(random: Random, fields: Fields): globalThis.Record<string, unknown> {
  const input: globalThis.Record<string, unknown> = {};
  for (const [name, kind] of Object.entries(fields)) {
    const value = validValue(random, kind);
    if (value !== undefined) {
      input[name] = value;
    }
  }
  return input;
}

/** A record that fits its declaration, with the ID given. */
export function validRecord(random: Random, declared: RecordDeclaration, id: string): RecordRow {
  return { ...validInput(random, declared.fields), id };
}

/** One value that breaks a limit of its kind, and the words for the limit. */
export type Breach = { readonly value: unknown; readonly breaks: string };

/** The values that break a kind with no parts. A `?` form takes null, so null is no breach. */
function plainBreaches(kind: string): Breach[] {
  const base = kind.replace('?', '');
  const missing: Breach[] = kind.endsWith('?') ? [] : [{ value: undefined, breaks: 'is required' }];
  return Match.value(base).pipe(
    Match.withReturnType<Breach[]>(),
    Match.when('json', () => []),
    Match.whenOr('string', 'new-id', 'now', () => [{ value: 42, breaks: 'is a string' }]),
    Match.when('number', () => [...missing, { value: 'x', breaks: 'is a number' }]),
    Match.when('integer', () => [...missing, { value: 1.5, breaks: 'is a whole number' }]),
    Match.when('boolean', () => [...missing, { value: 'yes', breaks: 'is true or false' }]),
    Match.when('array', () => [...missing, { value: {}, breaks: 'is an array' }]),
    Match.when('object', () => [...missing, { value: [], breaks: 'is a plain object' }]),
    Match.orElse(() => []),
  );
}

/**
 * Each value that breaks one declared limit of the kind: a text that is too
 * long or too short, a value outside `oneOf`, a value of another kind, a
 * required value left out, and the same inside a list or a shape. `json`
 * has no limit, and a stamp is filled when it is left out.
 */
export function breaches(random: Random, kind: InputField): Breach[] {
  if (typeof kind !== 'object') {
    const found = plainBreaches(kind);
    // A plain string that is left out is refused too, but a stamp is filled.
    return kind === 'string' ? [{ value: undefined, breaks: 'is required' }, ...found] : found;
  }
  return Match.value(kind).pipe(
    Match.withReturnType<Breach[]>(),
    Match.discriminatorsExhaustive('kind')({
      string: (field) => {
        const min = field.min ?? 0;
        return [
          { value: textOf(random, field.max + 1), breaks: `is at most ${field.max} characters` },
          ...(min > 0
            ? [{ value: textOf(random, min - 1), breaks: `is at least ${min} characters` }]
            : []),
          { value: 42, breaks: 'is a string' },
          { value: undefined, breaks: 'is required' },
        ];
      },
      enum: (field) => [
        { value: `not-${field.values.join('-')}`, breaks: `is one of ${field.values.join(', ')}` },
        { value: undefined, breaks: 'is required' },
      ],
      list: (field) => {
        const inner = breaches(random, field.of).filter((breach) => breach.value !== undefined);
        return [
          { value: 'x', breaks: 'is a list' },
          { value: undefined, breaks: 'is required' },
          ...inner.map((breach) => ({
            value: [breach.value],
            breaks: `has items that ${breach.breaks}`,
          })),
        ];
      },
      shape: (field) => {
        const base = validInput(random, field.fields);
        return [
          { value: 'x', breaks: 'is a plain object' },
          { value: undefined, breaks: 'is required' },
          ...Object.entries(field.fields).flatMap(([name, of]) =>
            breaches(random, of).map((breach) => ({
              value: { ...base, [name]: breach.value },
              breaks: `has a field ${name} that ${breach.breaks}`,
            })),
          ),
        ];
      },
      optional: (field) =>
        breaches(random, field.of).filter((breach) => breach.value !== undefined),
    }),
  );
}
