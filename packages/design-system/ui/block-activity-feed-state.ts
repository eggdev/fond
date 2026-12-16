import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';
import { CalendarClock, FolderOpen, MessageSquare, Rocket } from 'lucide';

export const FEED_KINDS = ['comment', 'release', 'change', 'file'] as const;
export type FeedKind = (typeof FEED_KINDS)[number];

const Ev = Schema.Struct({
  id: Schema.String,
  who: Schema.String,
  hue: Schema.Literals(BlockColors.hues),
  verb: Schema.String,
  target: Schema.String,
  detail: Schema.String,
  body: Schema.String,
  kind: Schema.Literals(FEED_KINDS),
  /** Days back from today: 0 is today, 1 is yesterday. */
  day: Schema.Number,
  /** Minutes after midnight. */
  at: Schema.Number,
  unread: Schema.Boolean,
});
export type FeedEvent = typeof Ev.Type;

const t = (h: number, m: number) => h * 60 + m;

const START: ReadonlyArray<FeedEvent> = [
  {
    id: 'e-ao',
    who: 'Amara Osei',
    hue: 'sky',
    verb: 'commented on',
    target: 'Reminder timing',
    detail: 'Patient app, can we send the SMS 24 hours ahead instead of 48?',
    body: 'Can we send the SMS 24 hours ahead instead of 48? Harbour Street lost four slots last week because patients forgot by the day itself.',
    kind: 'comment',
    day: 0,
    at: t(10, 42),
    unread: true,
  },
  {
    id: 'e-tr',
    who: 'Tomás Reyes',
    hue: 'emerald',
    verb: 'shipped',
    target: 'Waitlist auto-fill',
    detail: 'Calendar, version 4.18 to every clinic',
    body: 'Version 4.18 is live at every clinic. A freed slot is now offered to the next patient on the waitlist without anyone calling.',
    kind: 'release',
    day: 0,
    at: t(10, 5),
    unread: true,
  },
  {
    id: 'e-lf',
    who: 'Lena Fischer',
    hue: 'violet',
    verb: 'moved',
    target: "Dr Haddad's Tuesday clinic",
    detail: 'Mill Lane, 9:00 to 10:30, room 3',
    body: 'The Tuesday clinic now starts at 10:30 in room 3. The eleven patients booked that morning were told by text.',
    kind: 'change',
    day: 0,
    at: t(9, 31),
    unread: true,
  },
  {
    id: 'e-km',
    who: 'Kofi Mensah',
    hue: 'orange',
    verb: 'added 3 forms to',
    target: 'New patient intake',
    detail: 'Shared files, consent, history and allergies',
    body: 'Consent, medical history and allergies. Patients fill them in on their phone before a first visit.',
    kind: 'file',
    day: 0,
    at: t(8, 57),
    unread: false,
  },
  {
    id: 'e-hs',
    who: 'Hana Sato',
    hue: 'rose',
    verb: 'replied in',
    target: 'Room double-booking',
    detail: 'Support, it was the daylight saving shift on Sunday',
    body: 'It was the daylight saving shift on Sunday. The clinic clock moved but the room calendar did not. Both now follow the same clock.',
    kind: 'comment',
    day: 1,
    at: t(17, 20),
    unread: true,
  },
  {
    id: 'e-jb',
    who: 'Jonas Berg',
    hue: 'sky',
    verb: 'paused the rollout of',
    target: 'Video visits',
    detail: 'Patient app, held at 20 percent of clinics',
    body: 'Video visits stays at 20 percent of clinics while we look at the join link on older phones.',
    kind: 'release',
    day: 1,
    at: t(16, 2),
    unread: true,
  },
  {
    id: 'e-mc',
    who: 'Mia Clarke',
    hue: 'emerald',
    verb: 'added a room to',
    target: 'Northgate',
    detail: 'Rooms, physio room 5 opens Monday',
    body: 'Physio room 5 opens on Monday with its own column in the day view.',
    kind: 'change',
    day: 1,
    at: t(14, 48),
    unread: false,
  },
  {
    id: 'e-ra',
    who: 'Ruth Adeyemi',
    hue: 'amber',
    verb: 'uploaded',
    target: 'October no-show report',
    detail: 'Reports, PDF, 12 pages',
    body: 'No-shows fell for the third month running. The table by clinic is on page 9.',
    kind: 'file',
    day: 1,
    at: t(11, 15),
    unread: false,
  },
];

/** Updates that arrive while the feed is open: the first is waiting at the start. */
const INCOMING: ReadonlyArray<FeedEvent> = [
  {
    id: 'e-pn',
    who: 'Priya Nair',
    hue: 'amber',
    verb: 'commented on',
    target: 'Waitlist auto-fill',
    detail: 'Calendar, The Quay already filled two gaps this morning',
    body: 'The Quay already filled two gaps this morning. Both patients accepted within five minutes of the offer.',
    kind: 'comment',
    day: 0,
    at: t(10, 51),
    unread: true,
  },
  {
    id: 'e-oh',
    who: 'Omar Haddad',
    hue: 'indigo',
    verb: 'shared',
    target: 'Holiday rota',
    detail: 'Shared files, December and January',
    body: 'The rota for December and January, two pages. Ask for leave by the first of the month.',
    kind: 'file',
    day: 0,
    at: t(10, 53),
    unread: true,
  },
  {
    id: 'e-lf2',
    who: 'Lena Fischer',
    hue: 'violet',
    verb: 'closed',
    target: 'Orchard Road on Friday',
    detail: 'Opening hours, staff training day',
    body: 'Orchard Road is closed all day on Friday for staff training. Booked patients were offered another day.',
    kind: 'change',
    day: 0,
    at: t(10, 56),
    unread: true,
  },
];

/** How long the next update takes to arrive. */
export const ARRIVAL_MS = 4500;

export const KIND_ICONS: Readonly<globalThis.Record<FeedKind, ReadonlyArray<IconShape>>> = {
  comment: MessageSquare,
  release: Rocket,
  change: CalendarClock,
  file: FolderOpen,
};

const KIND_HUES: Readonly<globalThis.Record<FeedKind, Hue>> = {
  comment: 'sky',
  release: 'emerald',
  change: 'violet',
  file: 'orange',
};

/** The tint and ink of a kind's badge. */
export const kindBadge = (kind: FeedKind) => ({
  background: BlockColors.withAlpha(BlockColors.hueColors[KIND_HUES[kind]].fill, 0.25),
  ink: BlockColors.hueColors[KIND_HUES[kind]].ink,
});

/** The tint and ink of a person's initials. */
export const personTint = (hue: Hue) => ({
  background: BlockColors.withAlpha(BlockColors.hueColors[hue].fill, 0.2),
  ink: BlockColors.hueColors[hue].ink,
});

/** The blue of the unread dot. */
export const UNREAD_DOT = 'oklch(74.6% 0.16 232.661)';

export const FILTERS: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'comment', label: 'Comments' },
  { id: 'change', label: 'Changes' },
  { id: 'release', label: 'Releases' },
  { id: 'file', label: 'Files' },
];

const pad = (n: number) => String(n).padStart(2, '0');
/** Minutes after midnight as `09:12`. */
export const hhmm = (minutes: number) =>
  `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
/** `Today Oct 31` and `Yesterday Oct 30`: the name and the date of a day. */
export const dayHeading = (daysBack: number): readonly [string, string] => [
  ['Today', 'Yesterday'][daysBack] ?? 'Earlier',
  `Oct ${31 - daysBack}`,
];
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Initials of a name: two letters, with a title or an article left out. */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/u)
    .filter((word) => word !== '' && !/^(?:dr|the)$/iu.test(word))
    .map((word) => word.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const BlockActivityFeedMessage = UiSchema.TaggedEnum({
  Filtered: { value: Schema.String },
  Toggled: { id: Schema.String },
  MarkedAllRead: {},
  Arrived: {},
  ShowedNew: {},
});

export const blockActivityFeedSpec = {
  name: 'DesignSystemBlockActivityFeed',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    events: Schema.Array(Ev),
    pending: Schema.Array(Ev),
    later: Schema.Array(Ev),
    filter: Schema.String,
    open: Schema.String,
  }),
  message: BlockActivityFeedMessage,
} as const;

/** Newest first within a day, today before yesterday. */
const byRecency = (a: Pick<FeedEvent, 'day' | 'at'>, b: Pick<FeedEvent, 'day' | 'at'>) =>
  a.day - b.day || b.at - a.at;

const definition = Component.define(blockActivityFeedSpec);
const Message = BlockActivityFeedMessage;

const state = {
  init: definition.init(() => ({
    events: START,
    pending: INCOMING.slice(0, 1),
    later: INCOMING.slice(1),
    filter: 'all',
    open: '',
  })),
  update: definition.update({
    Filtered: ($, { value }) => $.evolve({ filter: value, open: '' }),
    Toggled: ($, { id }) =>
      $.evolve({
        open: $.model.open === id ? '' : id,
        events: $.model.events.map((e) => (e.id === id ? { ...e, unread: false } : e)),
      }),
    MarkedAllRead: ($) =>
      $.evolve({ events: $.model.events.map((e) => (e.unread ? { ...e, unread: false } : e)) }),
    Arrived: ($) => {
      const next = $.model.later[0];
      return next === undefined
        ? $.model
        : $.evolve({ pending: [...$.model.pending, next], later: $.model.later.slice(1) });
    },
    ShowedNew: ($) =>
      $.model.pending.length === 0
        ? $.model
        : $.evolve({
            events: [...$.model.events, ...$.model.pending].toSorted(byRecency),
            pending: [],
          }),
  }),
  /** One arrival at a time: the timer restarts each time one lands. */
  subscriptions: definition.subscriptions(({ model }) => [
    model.later.length > 0 &&
      Subscription.make('block-activity-feed-arrival', model.later.length, () =>
        Stream.fromEffect(Effect.sleep(`${ARRIVAL_MS} millis`)).pipe(Stream.as(Message.Arrived())),
      ),
  ]),
};

type Model = typeof blockActivityFeedSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockActivityFeedSpec.props.Type
>;
const blockActivityFeedStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws: counts, the rows to show and the days they fall on. */
export function blockActivityFeedView(model: Model) {
  const { events, pending } = model;
  const unread = events.filter((e) => e.unread).length;
  const count = (id: string) =>
    id === 'all' ? events.length : events.filter((e) => e.kind === id).length;
  const shown = events.filter((e) => model.filter === 'all' || e.kind === model.filter);
  const days = [...new Set(shown.map((e) => e.day))].toSorted((a, b) => a - b);
  return { events, pending, unread, count, shown, days };
}

type BlockActivityFeedStateUpdate = Component.Update<
  typeof blockActivityFeedSpec.model.Type,
  typeof blockActivityFeedSpec.message.Type,
  never,
  typeof blockActivityFeedSpec.props.Type
>;

export const blockActivityFeedState = {
  ...blockActivityFeedStateRaw,
  update: ($: BlockActivityFeedStateUpdate, message: typeof blockActivityFeedSpec.message.Type) =>
    blockActivityFeedStateRaw.update($, message),
};
