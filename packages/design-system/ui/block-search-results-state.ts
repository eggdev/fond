import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export type SearchKind = 'doc' | 'person' | 'file';
export type SearchTeam = 'Front desk' | 'Clinical' | 'Billing' | 'Operations';

export type SearchItem = {
  readonly id: string;
  readonly kind: SearchKind;
  readonly title: string;
  readonly blurb: string;
  readonly body: string;
  readonly path: string;
  readonly who: string;
  readonly editor: string;
  readonly days: number;
  readonly team: SearchTeam;
};

export const SEARCH_ITEMS: ReadonlyArray<SearchItem> = [
  {
    id: 'd1',
    kind: 'doc',
    title: 'No-show policy for all clinics',
    blurb: 'Patients who miss two booked visits in a quarter are asked to pay a deposit.',
    body: 'We ask a deposit only after a second missed visit in the same quarter. The front desk sends a friendly note after the first. Deposits are refunded at the next visit.',
    path: 'Handbook / Bookings',
    who: 'Ines Moreau',
    editor: 'Ines Moreau',
    days: 2,
    team: 'Front desk',
  },
  {
    id: 'd2',
    kind: 'doc',
    title: 'Reminder texts: timing and wording',
    blurb: 'Reminders go out 48 hours and 2 hours before each visit, with a link to rebook.',
    body: 'Two reminders per booking. The first goes 48 hours before and offers a rebook link. The second goes 2 hours before and gives the room and the practitioner.',
    path: 'Handbook / Patients',
    who: 'Ola Nwosu',
    editor: 'Ola Nwosu',
    days: 5,
    team: 'Front desk',
  },
  {
    id: 'd3',
    kind: 'doc',
    title: 'Room booking rules at Harbour Street',
    blurb: 'Treatment rooms 1 to 4 can be booked by any practitioner; room 5 is for minor surgery.',
    body: 'Rooms 1 to 4 are shared. Room 5 needs a surgery booking and a cleaning slot after each use. Book rooms at least a day ahead for group sessions.',
    path: 'Clinics / Harbour Street',
    who: 'Mateo Ruiz',
    editor: 'Mateo Ruiz',
    days: 12,
    team: 'Operations',
  },
  {
    id: 'd4',
    kind: 'doc',
    title: 'Holiday rota, December',
    blurb: 'Each clinic keeps one practitioner and one front desk person on every weekday.',
    body: 'Ask for leave by the first of the month. The clinic manager confirms the rota a week before the holiday starts, and swaps are agreed in the team channel.',
    path: 'Team / Rotas',
    who: 'Grace Holm',
    editor: 'Grace Holm',
    days: 1,
    team: 'Operations',
  },
  {
    id: 'd5',
    kind: 'doc',
    title: 'Card refunds and deposits',
    blurb:
      'Refund a deposit from the visit page; the money is back on the card in three to five days.',
    body: 'Open the visit, choose Refund deposit and pick a reason. Refunds over $200 need a second approval from the billing lead.',
    path: 'Handbook / Billing',
    who: 'Ines Moreau',
    editor: 'Ines Moreau',
    days: 8,
    team: 'Billing',
  },
  {
    id: 'd6',
    kind: 'doc',
    title: 'New patient form, adult version',
    blurb: 'The form asks for allergies, current medicines and a contact for emergencies.',
    body: 'Patients fill the form before a first visit. The practitioner reads the allergies and medicines before the patient comes in.',
    path: 'Forms',
    who: 'Dr Lena Brandt',
    editor: 'Dr Lena Brandt',
    days: 21,
    team: 'Clinical',
  },
  {
    id: 'p1',
    kind: 'person',
    title: 'Dr Lena Brandt',
    blurb: 'Physiotherapist at Harbour Street and Orchard Road, books in 40 minute visits.',
    body: 'Lena sees patients on Monday to Thursday and keeps Friday for the new patient forms.',
    path: 'People / Clinical',
    who: 'Grace Holm',
    editor: 'Grace Holm',
    days: 28,
    team: 'Clinical',
  },
  {
    id: 'p2',
    kind: 'person',
    title: 'Ines Moreau',
    blurb: 'Billing lead. Approves refunds over $200 and owns the no-show policy.',
    body: 'Ines closes the books on the first working day of each month and answers billing questions from the clinics.',
    path: 'People / Billing',
    who: 'Grace Holm',
    editor: 'Grace Holm',
    days: 42,
    team: 'Billing',
  },
  {
    id: 'p3',
    kind: 'person',
    title: 'Ola Nwosu',
    blurb: 'Front desk at Northgate. Writes the reminder texts and the booking page notes.',
    body: 'Ola runs the Northgate front desk mornings and keeps the reminder wording up to date.',
    path: 'People / Front desk',
    who: 'Grace Holm',
    editor: 'Grace Holm',
    days: 14,
    team: 'Front desk',
  },
  {
    id: 'p4',
    kind: 'person',
    title: 'Mateo Ruiz',
    blurb: 'Operations at Harbour Street. Looks after rooms, equipment and the cleaning rota.',
    body: 'Mateo orders supplies on Tuesdays and walks every treatment room before the clinic opens.',
    path: 'People / Operations',
    who: 'Grace Holm',
    editor: 'Grace Holm',
    days: 60,
    team: 'Operations',
  },
  {
    id: 'f1',
    kind: 'file',
    title: 'reminder-text-results-october.csv',
    blurb: 'Replies and rebookings for every reminder text sent in October.',
    body: '4,812 reminder texts, 612 rebookings, 9.2% fewer no-shows than September. One row per text.',
    path: 'Files / Reports',
    who: 'Ola Nwosu',
    editor: 'Ola Nwosu',
    days: 3,
    team: 'Front desk',
  },
  {
    id: 'f2',
    kind: 'file',
    title: 'room-plan-harbour-street.pdf',
    blurb: 'Floor plan with the five treatment rooms and the waiting area.',
    body: 'One page, drawn to scale, with the fire exits and the cleaning cupboard marked.',
    path: 'Files / Clinics',
    who: 'Mateo Ruiz',
    editor: 'Mateo Ruiz',
    days: 90,
    team: 'Operations',
  },
  {
    id: 'f3',
    kind: 'file',
    title: 'deposit-refunds-q3.xlsx',
    blurb: 'Every deposit refunded in the third quarter, with the reason and who approved it.',
    body: '212 refunds worth $18,400 in total. One sheet per month, with a summary tab for the billing lead.',
    path: 'Files / Billing',
    who: 'Ines Moreau',
    editor: 'Ines Moreau',
    days: 28,
    team: 'Billing',
  },
  {
    id: 'f4',
    kind: 'file',
    title: 'new-patient-form-child.pdf',
    blurb: "The children's version of the new patient form, with a section for the parent.",
    body: 'Two pages. The parent signs the second page and lists any allergies the child has.',
    path: 'Files / Forms',
    who: 'Dr Lena Brandt',
    editor: 'Dr Lena Brandt',
    days: 42,
    team: 'Clinical',
  },
];

export const SEARCH_KINDS: ReadonlyArray<{
  readonly id: SearchKind;
  readonly label: string;
  readonly noun: string;
  readonly open: string;
}> = [
  { id: 'doc', label: 'Documents', noun: 'Document', open: 'Open' },
  { id: 'person', label: 'People', noun: 'Person', open: 'Open profile' },
  { id: 'file', label: 'Files', noun: 'File', open: 'Open' },
];

export const SEARCH_TEAMS: ReadonlyArray<SearchTeam> = [
  'Front desk',
  'Clinical',
  'Billing',
  'Operations',
];

export const SEARCH_SORTS = [
  { value: 'best', label: 'Best match' },
  { value: 'newest', label: 'Newest' },
  { value: 'az', label: 'A to Z' },
] as const;

export const SEARCH_RECENT = ['no-show policy', 'room booking', 'Dr Brandt'] as const;
const SEARCH_SUGGESTED = ['reminder texts', 'holiday rota', 'new patient form', 'card refunds'];
export const SEARCH_SUGGESTIONS = [
  ...SEARCH_RECENT.map((text) => ({ text, label: 'Recent' })),
  ...SEARCH_SUGGESTED.map((text) => ({ text, label: 'Suggested' })),
];

export const searchAge = (days: number) => {
  if (days === 0) {
    return 'today';
  }
  if (days === 1) {
    return 'yesterday';
  }
  if (days < 14) {
    return `${days} days ago`;
  }
  if (days < 56) {
    return `${Math.round(days / 7)} weeks ago`;
  }
  return `${Math.round(days / 30)} months ago`;
};

export type SearchFilters = {
  readonly query: string;
  readonly types: ReadonlyArray<string>;
  readonly teams: ReadonlyArray<string>;
  readonly sort: string;
};

const matchScore = (item: SearchItem, query: string): number => {
  const q = query.trim().toLowerCase();
  if (q === '') {
    return 1;
  }
  const title = item.title.toLowerCase().includes(q) ? 3 : 0;
  const rest = item.blurb.toLowerCase().includes(q) || item.body.toLowerCase().includes(q) ? 1 : 0;
  return title + rest;
};

export const searchPass =
  (f: SearchFilters, skip: 'types' | 'teams' | null) => (item: SearchItem) =>
    matchScore(item, f.query) > 0 &&
    (skip === 'types' || f.types.length === 0 || f.types.includes(item.kind)) &&
    (skip === 'teams' || f.teams.length === 0 || f.teams.includes(item.team));

export const runSearch = (f: SearchFilters): ReadonlyArray<SearchItem> => {
  const hits = SEARCH_ITEMS.filter(searchPass(f, null));
  const order = (i: SearchItem) => SEARCH_ITEMS.indexOf(i);
  if (f.sort === 'newest') {
    return hits.toSorted((a, b) => a.days - b.days || order(a) - order(b));
  }
  if (f.sort === 'az') {
    return hits.toSorted((a, b) => a.title.localeCompare(b.title));
  }
  return hits.toSorted(
    (a, b) => matchScore(b, f.query) - matchScore(a, f.query) || order(a) - order(b),
  );
};

export const highlightParts = (
  text: string,
  query: string,
): ReadonlyArray<{ readonly text: string; readonly hit: boolean }> => {
  const q = query.trim();
  if (q === '') {
    return [{ text, hit: false }];
  }
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const out: { readonly text: string; readonly hit: boolean }[] = [];
  let at = 0;
  for (;;) {
    const hit = lower.indexOf(needle, at);
    if (hit === -1) {
      break;
    }
    if (hit > at) {
      out.push({ text: text.slice(at, hit), hit: false });
    }
    out.push({ text: text.slice(hit, hit + needle.length), hit: true });
    at = hit + needle.length;
  }
  if (at < text.length) {
    out.push({ text: text.slice(at), hit: false });
  }
  return out;
};

export const BlockSearchResultsMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Focused: {},
  Blurred: {},
  MovedSuggestion: { delta: Schema.Number },
  PickedSuggestion: { text: Schema.String },
  ToggledType: { id: Schema.String, on: Schema.Boolean },
  ToggledTeam: { id: Schema.String, on: Schema.Boolean },
  SetSort: { value: Schema.String },
  Selected: { id: Schema.String },
  MovedSelection: { to: Schema.String },
  Opened: { id: Schema.String },
});

export const blockSearchResultsSpec = {
  name: 'DesignSystemBlockSearchResults',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    query: Schema.String,
    types: Schema.Array(Schema.String),
    teams: Schema.Array(Schema.String),
    sort: Schema.String,
    selected: Schema.String,
    focused: Schema.Boolean,
    suggest: Schema.Number,
    opened: Schema.String,
  }),
  message: BlockSearchResultsMessage,
} as const;

const definition = Component.define(blockSearchResultsSpec);
const Message = BlockSearchResultsMessage;

const state = {
  init: definition.init(() => ({
    query: 'reminder',
    types: [],
    teams: [],
    sort: 'best',
    selected: 'd2',
    focused: false,
    suggest: -1,
    opened: '',
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ query: value, suggest: -1, selected: '' }),
    Cleared: ($) => $.evolve({ query: '', selected: '', suggest: -1 }),
    Focused: ($) => $.evolve({ focused: true }),
    Blurred: ($) => $.evolve({ focused: false, suggest: -1 }),
    MovedSuggestion: ($, { delta }) =>
      $.evolve({
        suggest:
          (($.model.suggest + delta + 1 + SEARCH_SUGGESTIONS.length + 1) %
            (SEARCH_SUGGESTIONS.length + 1)) -
          1,
      }),
    PickedSuggestion: ($, { text }) =>
      $.evolve({ query: text, selected: '', suggest: -1, focused: false }),
    ToggledType: ($, { id, on }) =>
      $.evolve({
        types: on ? [...$.model.types, id] : $.model.types.filter((t) => t !== id),
        selected: '',
      }),
    ToggledTeam: ($, { id, on }) =>
      $.evolve({
        teams: on ? [...$.model.teams, id] : $.model.teams.filter((t) => t !== id),
        selected: '',
      }),
    SetSort: ($, { value }) => $.evolve({ sort: value }),
    Selected: ($, { id }) => $.evolve({ selected: id }),
    MovedSelection: ($, { to }) => $.evolve({ selected: to }),
    Opened: ($, { id }) => $.evolve({ opened: id }),
  }),
};

type Model = typeof blockSearchResultsSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSearchResultsSpec.props.Type
>;

export const blockSearchResultsState = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};
