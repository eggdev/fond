import type { Hue } from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

export const FEEDBACK_ME = 'Mia Clarke';

export const FeedbackStatus = Schema.Literals(['review', 'planned', 'progress', 'shipped']);
export type FeedbackStatus = typeof FeedbackStatus.Type;

export const FEEDBACK_STATUS: Readonly<
  globalThis.Record<
    FeedbackStatus,
    {
      readonly label: string;
      readonly hue: Hue | null;
      readonly hollow: boolean;
    }
  >
> = {
  review: { label: 'Under review', hue: null, hollow: true },
  planned: { label: 'Planned', hue: 'sky', hollow: true },
  progress: { label: 'In progress', hue: 'amber', hollow: false },
  shipped: { label: 'Shipped', hue: 'emerald', hollow: false },
};

export const FEEDBACK_AREAS: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly hue: Hue;
}> = [
  { id: 'calendar', label: 'Calendar', hue: 'sky' },
  { id: 'reminders', label: 'Reminders', hue: 'violet' },
  { id: 'patient-app', label: 'Patient app', hue: 'pink' },
  { id: 'billing', label: 'Billing', hue: 'emerald' },
  { id: 'rooms', label: 'Rooms', hue: 'orange' },
  { id: 'reports', label: 'Reports', hue: 'amber' },
];

const FeedbackComment = Schema.Struct({
  who: Schema.String,
  when: Schema.String,
  text: Schema.String,
});

export const FeedbackItem = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  desc: Schema.String,
  status: FeedbackStatus,
  area: Schema.String,
  votes: Schema.Number,
  voted: Schema.Boolean,
  comments: Schema.Number,
  author: Schema.String,
  when: Schema.String,
  age: Schema.Number,
  voters: Schema.Array(Schema.String),
  thread: Schema.Array(FeedbackComment),
});
export type FeedbackItem = typeof FeedbackItem.Type;

export const INITIAL_FEEDBACK_ITEMS: ReadonlyArray<FeedbackItem> = [
  {
    id: 'i1',
    title: "Two-way sync with the clinic's own calendar",
    desc: 'Changes made in either place show up in the other within a minute.',
    status: 'planned',
    area: 'calendar',
    votes: 418,
    voted: false,
    comments: 41,
    author: 'Amara Osei',
    when: '2 months ago',
    age: 60,
    voters: ['Lena Fischer', 'Kofi Mensah'],
    thread: [
      {
        who: 'Lena Fischer',
        when: '6 days ago',
        text: 'We keep two calendars at Mill Lane today. This would save the front desk an hour a day.',
      },
      {
        who: 'Tomás Reyes',
        when: '2 days ago',
        text: 'Planned for January. We start with the two most used calendar apps.',
      },
    ],
  },
  {
    id: 'i2',
    title: 'Let patients join a waitlist from the reminder text',
    desc: 'One tap on the reminder puts them in line for an earlier slot.',
    status: 'progress',
    area: 'reminders',
    votes: 353,
    voted: true,
    comments: 38,
    author: 'Hana Sato',
    when: '4 weeks ago',
    age: 28,
    voters: ['Omar Haddad', 'Ruth Adeyemi'],
    thread: [
      {
        who: 'Omar Haddad',
        when: '3 days ago',
        text: 'Patients already reply to the reminder, so this feels natural.',
      },
    ],
  },
  {
    id: 'i3',
    title: 'Split one invoice between two payers',
    desc: 'Insurer and patient each get their own share on the same visit.',
    status: 'shipped',
    area: 'billing',
    votes: 287,
    voted: false,
    comments: 19,
    author: 'Tomás Reyes',
    when: '4 months ago',
    age: 120,
    voters: ['Priya Nair', 'Amara Osei'],
    thread: [],
  },
  {
    id: 'i4',
    title: 'Book a room and a practitioner in one step',
    desc: 'Pick a slot and Fernhill finds a free room that has the right equipment.',
    status: 'review',
    area: 'rooms',
    votes: 164,
    voted: false,
    comments: 12,
    author: 'Kofi Mensah',
    when: '9 days ago',
    age: 9,
    voters: [FEEDBACK_ME, 'Hana Sato'],
    thread: [
      {
        who: 'Hana Sato',
        when: 'yesterday',
        text: 'Our hydrotherapy room needs this more than anything.',
      },
    ],
  },
  {
    id: 'i5',
    title: 'Weekly no-show summary by email',
    desc: "Every Monday, each clinic manager gets last week's no-shows by practitioner.",
    status: 'planned',
    area: 'reports',
    votes: 133,
    voted: false,
    comments: 8,
    author: 'Ruth Adeyemi',
    when: '6 weeks ago',
    age: 42,
    voters: ['Jonas Berg', 'Omar Haddad'],
    thread: [],
  },
  {
    id: 'i6',
    title: 'Patients upload a referral letter before the visit',
    desc: "The letter lands in the patient's file, so nobody scans paper at the desk.",
    status: 'review',
    area: 'patient-app',
    votes: 97,
    voted: false,
    comments: 15,
    author: 'Omar Haddad',
    when: '4 days ago',
    age: 4,
    voters: ['Amara Osei', 'Priya Nair'],
    thread: [],
  },
];

export const FEEDBACK_FILTERS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'review', label: 'Under review' },
  { value: 'planned', label: 'Planned' },
  { value: 'progress', label: 'In progress' },
  { value: 'shipped', label: 'Complete' },
];

export const FEEDBACK_SORTS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: 'top', label: 'Top' },
  { value: 'new', label: 'New' },
];

export const feedbackInitials = (name: string) =>
  name
    .split(' ')
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
