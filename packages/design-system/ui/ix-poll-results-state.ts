import type { IxPollOption } from '@repo/design-system/ui/ix-poll-results-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type IxPollRow = IxPollOption & {
  readonly share: number;
  readonly percent: number;
  readonly winner: boolean;
  readonly mine: boolean;
};

export const ixPollOptionSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  votes: Schema.Number,
});

export const ixPollResultsMessage = UiSchema.TaggedEnum({
  Pressed: { id: Schema.String },
});

export const ixPollResultsEvents = UiSchema.TaggedEnum({
  Voted: { id: Schema.String },
});

export const ixPollResultsSpec = {
  name: 'IxPollResults',
  props: Schema.Struct({
    label: Schema.String,
    options: Schema.Array(ixPollOptionSchema),
    value: Schema.optional(Schema.NullOr(Schema.String)),
    defaultValue: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(Schema.String),
  }),
  message: ixPollResultsMessage,
  events: ixPollResultsEvents,
} as const;

export type IxPollResultsProps = typeof ixPollResultsSpec.props.Type;
export type IxPollResultsModel = typeof ixPollResultsSpec.model.Type;

export function initialIxPollResultsModel(props: IxPollResultsProps): IxPollResultsModel {
  return { internal: props.defaultValue ?? null };
}

export function ixPollRows(options: ReadonlyArray<IxPollOption>, chosen: string | null) {
  let total = 0;
  let top = 0;
  for (const option of options) {
    const votes = Math.max(0, option.votes);
    total += votes;
    if (votes > top) {
      top = votes;
    }
  }
  const rows: IxPollRow[] = options.map((option) => {
    const votes = Math.max(0, option.votes);
    const share = total > 0 ? votes / total : 0;
    return {
      ...option,
      votes,
      share,
      percent: Math.round(share * 100),
      winner: total > 0 && votes === top,
      mine: option.id === chosen,
    };
  });
  return { rows, total, chosen, revealed: chosen !== null };
}

export function ixPollAnnouncement(
  rows: ReadonlyArray<IxPollRow>,
  total: number,
  revealed: boolean,
): string {
  if (!revealed) {
    return '';
  }
  const winner = rows.find((row) => row.winner);
  return winner
    ? `Results: ${winner.label} leads with ${winner.percent} percent of ${total} votes`
    : `Results shown, ${total} votes`;
}
