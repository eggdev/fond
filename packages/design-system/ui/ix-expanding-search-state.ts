import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount, UiSchema } from 'effect/ui';

export const ixSearchAnnounceDelay = 500;

export const ixExpandingSearchMessage = UiSchema.TaggedEnum({
  ChangedQuery: { value: Schema.String },
  Cleared: {},
  Opened: {},
  Closed: {},
  SetFocused: { focused: Schema.Boolean },
  Blurred: {},
  EscapePressed: {},
  Submitted: {},
  Searched: { value: Schema.String },
  Announced: { text: Schema.String },
});

export const ixExpandingSearchEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Searched: { value: Schema.String },
  Submitted: { value: Schema.String },
  OpenChanged: { open: Schema.Boolean },
});

export const ixExpandingSearchSpec = {
  name: 'IxExpandingSearch',
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    debounce: Schema.Number,
    collapseOnBlur: Schema.Boolean,
    disabled: Schema.Boolean,
    resultCount: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    query: Schema.String,
    open: Schema.Boolean,
    focused: Schema.Boolean,
    announced: Schema.String,
  }),
  message: ixExpandingSearchMessage,
  events: ixExpandingSearchEvents,
} as const;

export type IxExpandingSearchProps = typeof ixExpandingSearchSpec.props.Type;
export type IxExpandingSearchModel = typeof ixExpandingSearchSpec.model.Type;

export function currentIxSearchQuery(
  props: IxExpandingSearchProps,
  model: IxExpandingSearchModel,
): string {
  return props.value ?? model.query;
}

export function currentIxSearchOpen(
  props: IxExpandingSearchProps,
  model: IxExpandingSearchModel,
): boolean {
  return props.open ?? model.open;
}

export function formatIxSearchAnnouncement(
  open: boolean,
  query: string,
  resultCount: number,
): string {
  if (!open || query.length === 0 || resultCount < 0) {
    return '';
  }
  return `${resultCount} ${resultCount === 1 ? 'result' : 'results'} for ${query}`;
}

export const ixExpandingSearchTimingEffect = Mount.makeStream(
  'IxExpandingSearchTimingEffect',
  {
    args: {
      open: Schema.Boolean,
      query: Schema.String,
      resultCount: Schema.Number,
      debounce: Schema.Number,
    },
  },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof ixExpandingSearchMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          let searchTimer: ReturnType<typeof setTimeout> | undefined;
          let announceTimer: ReturnType<typeof setTimeout> | undefined;
          let current = args;

          const scheduleAnnounce = (next: typeof args) => {
            if (announceTimer !== undefined) {
              clearTimeout(announceTimer);
            }
            announceTimer = setTimeout(() => {
              announceTimer = undefined;
              Queue.offerUnsafe(
                queue,
                ixExpandingSearchMessage.Announced({
                  text: formatIxSearchAnnouncement(next.open, next.query, next.resultCount),
                }),
              );
            }, ixSearchAnnounceDelay);
          };

          const scheduleSearch = (next: typeof args) => {
            if (searchTimer !== undefined) {
              clearTimeout(searchTimer);
            }
            searchTimer = setTimeout(() => {
              searchTimer = undefined;
              Queue.offerUnsafe(queue, ixExpandingSearchMessage.Searched({ value: next.query }));
            }, next.debounce);
          };

          scheduleAnnounce(current);

          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                const queryChanged = next.query !== current.query;
                const announceChanged =
                  queryChanged ||
                  next.open !== current.open ||
                  next.resultCount !== current.resultCount;
                current = next;
                if (queryChanged) {
                  scheduleSearch(next);
                }
                if (announceChanged) {
                  scheduleAnnounce(next);
                }
              }),
            ),
          );

          return () => {
            if (searchTimer !== undefined) {
              clearTimeout(searchTimer);
            }
            if (announceTimer !== undefined) {
              clearTimeout(announceTimer);
            }
          };
        }),
        (cleanup) => Effect.sync(() => cleanup()),
      ),
    ),
);

export const ixSearchMagnifierIcon = [
  ['circle', { cx: '11', cy: '11', r: '7' }],
  ['path', { d: 'm20 20-3.5-3.5' }],
] as const;

export const ixSearchClearIcon = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
] as const;
