import { Effect, Schema } from 'effect';

import type { ClutchConfig } from '@/clutch-config/schema';
import * as Parse from '@/issues/parse';

export type Intake = { github: string[]; linear: string[]; tracker: string[] };
const defaultIntake: Intake = { github: ['factory'], linear: [], tracker: ['todo'] };
const names = Schema.Array(Schema.String).check(
  Schema.isUnique(),
  Schema.makeFilter(
    (values) =>
      values.every((value) => value.length > 0 && value.length <= 50 && value.trim() === value) ||
      'Expected distinct trimmed labels with 1 to 50 characters.',
  ),
);
export const IntakeSchema = Schema.Struct({
  github: names.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => ['factory']))),
  linear: names.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
  tracker: names
    .check(
      Schema.isMinLength(1),
      Schema.makeFilter(
        (values) =>
          values.every((value) => Parse.statuses.some((status) => status === value)) ||
          'Expected known issue states.',
      ),
    )
    .pipe(Schema.withDecodingDefaultKey(Effect.sync(() => ['todo']))),
});

export function intakeOf(config: Pick<ClutchConfig, 'factory'> | undefined): Intake {
  return config?.factory?.intake ?? defaultIntake;
}
