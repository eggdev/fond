import * as Catalog from '@repo/journeys/types/catalog';
import { Array, Schema, SchemaGetter } from 'effect';

export type CoreJourney = (typeof Catalog.coreJourneys)[number];
const reason = Schema.String.check(Schema.isPattern(/\S/u));
const adopted = Schema.Struct({ status: Schema.Literal('adopted') });
export const CoreDecisionSchema = Schema.Union([
  Schema.Literal('adopted').pipe(
    Schema.decodeTo(adopted, {
      decode: SchemaGetter.transform(() => ({ status: 'adopted' as const })),
      encode: SchemaGetter.transform(() => 'adopted' as const),
    }),
  ),
  Schema.Struct({
    status: Schema.Literal('adopted'),
    without: Schema.Record(Schema.String, reason).check(
      Schema.makeFilter(
        (value) =>
          Array.isReadonlyArrayNonEmpty(Object.keys(value)) ||
          'Expected a map of failure states to reasons.',
      ),
    ),
  }),
  Schema.Struct({ status: Schema.Literal('n/a'), reason }),
]);
const count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
export const BudgetsSchema = Schema.Struct({
  layoutShift: Schema.optional(
    Schema.Number.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThan(1)),
  ),
  clicks: Schema.optional(
    Schema.Record(Schema.Literals(Catalog.coreJourneys), Schema.optional(count)),
  ),
  timeToValue: Schema.optional(Schema.Struct({ event: reason, seconds: count })),
});
