import type { IconShape } from '@repo/design-system/ui/options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Github, Star } from 'lucide';

/** The GitHub mark. */
export const githubMarkIcon: ReadonlyArray<IconShape> = Github;
const filledStar: ReadonlyArray<IconShape> = Star.map(([tag, attributes]): IconShape => [
  tag,
  { ...attributes, fill: 'currentColor' },
]);
/** An outline star while the repository is not starred, a filled one once it is. */
export const starIcon = (filled: boolean): ReadonlyArray<IconShape> => (filled ? filledStar : Star);

export const githubStarsMessage = UiSchema.TaggedEnum({ Pressed: {} });

export const githubStarsEvents = UiSchema.TaggedEnum({
  Toggled: { starred: Schema.Boolean },
});

export const githubStarsSpec = {
  name: 'GithubStars',
  props: Schema.Struct({
    repo: Schema.String,
    initialCount: Schema.Number,
    initialStarred: Schema.Boolean,
    label: Schema.String,
    activeLabel: Schema.String,
  }),
  model: Schema.Struct({ starred: Schema.Boolean, count: Schema.Number }),
  message: githubStarsMessage,
  events: githubStarsEvents,
} as const;

export type GithubStarsProps = typeof githubStarsSpec.props.Type;
export type GithubStarsModel = typeof githubStarsSpec.model.Type;

const short = (value: number) => (value < 10 ? Math.round(value * 10) / 10 : Math.round(value));

/** 82400 gives "82k", 1234 gives "1.2k", 999 stays "999", 1250000 gives "1.3M". */
export function formatStarCount(count: number): string {
  const whole = Math.max(0, Math.round(count));
  if (whole < 1000) {
    return String(whole);
  }
  const thousands = short(whole / 1000);
  // 999,600 rounds to "1000k", so it reads as "1M" instead.
  if (thousands < 1000) {
    return `${thousands}k`;
  }
  return `${short(whole / 1_000_000)}M`;
}

const exactFormat = new Intl.NumberFormat('en-US');

export function githubStarsInit(props: GithubStarsProps): GithubStarsModel {
  return { starred: props.initialStarred, count: Math.max(0, Math.round(props.initialCount)) };
}

/** A press stars or unstars the repository and moves the count by one. */
export function toggleGithubStars(model: GithubStarsModel): GithubStarsModel {
  const starred = !model.starred;
  return { starred, count: Math.max(0, model.count + (starred ? 1 : -1)) };
}

export function deriveGithubStars(props: GithubStarsProps, model: GithubStarsModel) {
  const exact = exactFormat.format(model.count);
  return {
    starred: model.starred,
    count: model.count,
    short: formatStarCount(model.count),
    exact,
    visibleLabel: model.starred ? props.activeLabel : props.label,
    name: `${props.label} ${props.repo} on GitHub`,
    status: `${exact} ${model.count === 1 ? 'star' : 'stars'}, ${model.starred ? 'starred' : 'not starred'}`,
  };
}
