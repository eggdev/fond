import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

export type BoardTone = 'blue' | 'green' | 'orange' | 'violet' | 'pink';

export const TONE_COLOR: Readonly<globalThis.Record<BoardTone, string>> = {
  blue: BlockColors.hueColors.sky.fill,
  green: BlockColors.hueColors.green.fill,
  orange: BlockColors.hueColors.orange.fill,
  violet: BlockColors.hueColors.violet.fill,
  pink: BlockColors.hueColors.pink.fill,
};

export type BoardPerson = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly tone: BoardTone;
};

export const PEOPLE: Readonly<globalThis.Record<string, BoardPerson>> = {
  iv: { id: 'iv', name: 'Ines Varga', initials: 'IV', tone: 'blue' },
  tr: { id: 'tr', name: 'Tomas Reyes', initials: 'TR', tone: 'green' },
  nh: { id: 'nh', name: 'Noor Haddad', initials: 'NH', tone: 'orange' },
  km: { id: 'km', name: 'Kofi Mensah', initials: 'KM', tone: 'violet' },
  lb: { id: 'lb', name: 'Lena Brandt', initials: 'LB', tone: 'pink' },
  ap: { id: 'ap', name: 'Arjun Patel', initials: 'AP', tone: 'green' },
};

/** The person "My work" shows. */
export const ME = 'iv';

export const TEAM: ReadonlyArray<BoardPerson> = ['iv', 'tr', 'nh', 'km', 'lb', 'ap'].flatMap(
  (id) => {
    const p = PEOPLE[id];
    return p ? [p] : [];
  },
);

export const STAGES = ['Planned', 'In progress', 'Review', 'Done'] as const;

export const TAGS: Readonly<globalThis.Record<string, BoardTone>> = {
  Booking: 'blue',
  Rooms: 'orange',
  Reminders: 'violet',
  Billing: 'pink',
};

export const BoardTaskSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  tag: Schema.String,
  date: Schema.String,
  owner: Schema.String,
  comments: Schema.Number,
  points: Schema.Number,
  stage: Schema.Number,
});

export type BoardTask = typeof BoardTaskSchema.Type;

export const INITIAL_TASKS: ReadonlyArray<BoardTask> = [
  {
    id: 't1',
    title: 'Let patients pick a room type when they book',
    tag: 'Booking',
    date: 'Nov 20',
    owner: 'iv',
    comments: 2,
    points: 3,
    stage: 0,
  },
  {
    id: 't2',
    title: 'Warn when two practitioners share a room',
    tag: 'Rooms',
    date: 'Nov 21',
    owner: 'km',
    comments: 0,
    points: 2,
    stage: 0,
  },
  {
    id: 't3',
    title: 'Send the reminder text 24 hours ahead',
    tag: 'Reminders',
    date: 'Nov 13',
    owner: 'nh',
    comments: 5,
    points: 3,
    stage: 1,
  },
  {
    id: 't4',
    title: 'Show deposit owed on the booking page',
    tag: 'Billing',
    date: 'Nov 14',
    owner: 'iv',
    comments: 1,
    points: 2,
    stage: 1,
  },
  {
    id: 't5',
    title: 'Room calendar loads in under a second',
    tag: 'Rooms',
    date: 'Nov 12',
    owner: 'tr',
    comments: 3,
    points: 3,
    stage: 2,
  },
  {
    id: 't6',
    title: 'Front desk can rebook a missed visit in one step',
    tag: 'Booking',
    date: 'Nov 12',
    owner: 'iv',
    comments: 4,
    points: 5,
    stage: 2,
  },
  {
    id: 't7',
    title: 'Reminder replies mark the visit confirmed',
    tag: 'Reminders',
    date: 'Nov 9',
    owner: 'lb',
    comments: 2,
    points: 2,
    stage: 3,
  },
  {
    id: 't8',
    title: 'Clinic invoices group by practitioner',
    tag: 'Billing',
    date: 'Nov 6',
    owner: 'ap',
    comments: 0,
    points: 3,
    stage: 3,
  },
];
