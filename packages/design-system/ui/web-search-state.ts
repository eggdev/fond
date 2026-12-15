import type {
  WebSearchOptions,
  WebSearchSite,
  WebSearchStatus,
} from '@repo/design-system/ui/web-search-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/** The label stops shimmering this long after the last page is read. */
const SETTLE_MS = 800;
/** A finished search waits this long, then starts again. */
const REPLAY_MS = 2800;

export const WebSearchMessage = UiSchema.TaggedEnum({
  Advanced: { from: Schema.Number },
  Toggled: {},
});

const WebSearchSiteSchema = Schema.Struct({
  title: Schema.String,
  url: Schema.String,
  discover: Schema.optional(Schema.Number),
  finish: Schema.optional(Schema.Number),
});

export const webSearchSpec = {
  name: 'WebSearch',
  props: Schema.Struct({
    query: Schema.String,
    sites: Schema.Array(WebSearchSiteSchema),
    autoplay: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ cursor: Schema.Number, open: Schema.Boolean }),
  message: WebSearchMessage,
} as const;

type Props = typeof webSearchSpec.props.Type;
type Model = typeof webSearchSpec.model.Type;

export const DEFAULT_QUERY = 'JWT auth vulnerabilities and middleware security best practices';
export const DEFAULT_SITES: ReadonlyArray<WebSearchSite> = [
  {
    title: 'JWT verification best practices',
    url: 'auth0.com/blog/jwt-security-best-practices',
    discover: 600,
    finish: 2400,
  },
  {
    title: 'Node.js authentication security guide',
    url: 'owasp.org/www-project-nodejs-goat',
    discover: 1600,
    finish: 4000,
  },
  {
    title: 'JWT attacks · Web Security Academy',
    url: 'portswigger.net/web-security/jwt',
    discover: 2800,
    finish: 5600,
  },
];

export function webSearchProps(options: WebSearchOptions): Props {
  return {
    query: options.query ?? DEFAULT_QUERY,
    sites: options.sites ?? DEFAULT_SITES,
    autoplay: options.autoplay ?? true,
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

type Event =
  | {
      readonly at: number;
      readonly kind: 'site';
      readonly index: number;
      readonly status: 'loading' | 'done';
    }
  | { readonly at: number; readonly kind: 'finished' }
  | { readonly at: number; readonly kind: 'reset' };

const discoverAt = (site: WebSearchSite, index: number) => site.discover ?? 600 + 1100 * index;
const finishAt = (site: WebSearchSite, index: number) =>
  site.finish ?? discoverAt(site, index) + 1800;

/** The schedule of one cycle, in the order it happens. The last event restarts the cycle. */
export function schedule(props: Props): ReadonlyArray<Event> {
  const steps = props.sites.flatMap((site, index): ReadonlyArray<Event> => [
    { at: discoverAt(site, index), kind: 'site', index, status: 'loading' },
    { at: finishAt(site, index), kind: 'site', index, status: 'done' },
  ]);
  const last = Math.max(0, ...steps.map((step) => step.at));
  return [
    ...steps.toSorted((a, b) => a.at - b.at),
    { at: last + SETTLE_MS, kind: 'finished' },
    { at: last + SETTLE_MS + REPLAY_MS, kind: 'reset' },
  ];
}

/** The cursor of a finished search: every event but the restart has happened. */
const settledCursor = (props: Props) => schedule(props).length - 1;

const definition = Component.define(webSearchSpec);
const state = {
  init: definition.init(($) => ({
    cursor: $.props.autoplay ? 0 : settledCursor($.props),
    open: true,
  })),
  update: definition.update({
    Advanced: ($, { from }) =>
      from === $.model.cursor
        ? $.evolve({ cursor: from + 1 >= schedule($.props).length ? 0 : from + 1 })
        : $.model,
    Toggled: ($) => $.evolve({ open: !$.model.open }),
  }),
  subscriptions: definition.subscriptions(({ model, props }) => {
    const events = schedule(props);
    const next = events[model.cursor];
    return [
      props.autoplay &&
        next !== undefined &&
        Subscription.make('web-search-advance', model.cursor, (from) =>
          Stream.fromEffect(Effect.sleep(`${next.at - (events[from - 1]?.at ?? 0)} millis`)).pipe(
            Stream.as(WebSearchMessage.Advanced({ from })),
          ),
        ),
    ];
  }),
};
type Update = Component.Update<Model, typeof WebSearchMessage.Type, never, Props>;
export const webSearchState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof WebSearchMessage.Type) => state.update($, message),
};

const STATUS_LABEL: globalThis.Record<WebSearchStatus, string> = {
  pending: 'waiting',
  loading: 'reading',
  done: 'read',
};
export const statusLabel = (status: WebSearchStatus) => STATUS_LABEL[status];

/** What a view draws from its model and props. */
export function webSearchView(model: Model, props: Props) {
  const statuses = props.sites.map((): WebSearchStatus => 'pending');
  let done = false;
  for (const event of schedule(props).slice(0, model.cursor)) {
    if (event.kind === 'site') {
      statuses[event.index] = event.status;
    } else if (event.kind === 'finished') {
      done = true;
    }
  }
  return {
    done,
    open: model.open,
    label: done ? 'Searched' : 'Searching',
    sites: props.sites.map((site, index) => ({ site, status: statuses[index] ?? 'pending' })),
  };
}
