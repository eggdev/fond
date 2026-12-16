import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

export type KanbanTone = 'blue' | 'green' | 'orange' | 'violet' | 'pink';

export const KANBAN_TONE_COLORS: Readonly<globalThis.Record<KanbanTone, string>> = {
  blue: BlockColors.hueColors.sky.fill,
  green: BlockColors.hueColors.emerald.fill,
  orange: BlockColors.hueColors.orange.fill,
  violet: BlockColors.hueColors.violet.fill,
  pink: BlockColors.hueColors.pink.fill,
};

export type KanbanPerson = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly tone: KanbanTone;
};

export const KANBAN_PEOPLE: Readonly<globalThis.Record<string, KanbanPerson>> = {
  iv: { id: 'iv', name: 'Ines Varga', initials: 'IV', tone: 'blue' },
  tr: { id: 'tr', name: 'Tomas Reyes', initials: 'TR', tone: 'green' },
  nh: { id: 'nh', name: 'Noor Haddad', initials: 'NH', tone: 'orange' },
  km: { id: 'km', name: 'Kofi Mensah', initials: 'KM', tone: 'violet' },
  lb: { id: 'lb', name: 'Lena Brandt', initials: 'LB', tone: 'pink' },
  ap: { id: 'ap', name: 'Arjun Patel', initials: 'AP', tone: 'green' },
};

export const KANBAN_COLUMNS: ReadonlyArray<{
  readonly id: string;
  readonly title: string;
  readonly limit?: number;
}> = [
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'Doing', limit: 3 },
  { id: 'checking', title: 'Checking', limit: 2 },
  { id: 'shipped', title: 'Shipped' },
];

export const KANBAN_LANES = [
  { id: 'urgent', title: 'Urgent' },
  { id: 'rest', title: 'Everything else' },
] as const;

export const KANBAN_LABEL_TONES: Readonly<globalThis.Record<string, KanbanTone>> = {
  'Patient app': 'blue',
  'Front desk': 'orange',
  Rooms: 'violet',
  Reports: 'pink',
};

export const KanbanCardSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  about: Schema.String,
  label: Schema.String,
  due: Schema.String,
  done: Schema.Number,
  subtasks: Schema.Number,
  points: Schema.Number,
  owner: Schema.String,
  status: Schema.String,
  urgent: Schema.Boolean,
});

export type KanbanCard = typeof KanbanCardSchema.Type;

export const INITIAL_KANBAN_CARDS: ReadonlyArray<KanbanCard> = [
  {
    id: 'FH-214',
    title: 'Patients can cancel from the reminder text',
    about: 'A reply of C cancels the visit and frees the slot for the waitlist.',
    label: 'Patient app',
    due: 'Nov 18',
    done: 0,
    subtasks: 4,
    points: 3,
    owner: 'nh',
    status: 'todo',
    urgent: true,
  },
  {
    id: 'FH-219',
    title: 'Print the day sheet for each room',
    about: "One printable sheet per room lists the day's visits in time order.",
    label: 'Rooms',
    due: 'Nov 24',
    done: 0,
    subtasks: 2,
    points: 2,
    owner: 'km',
    status: 'todo',
    urgent: false,
  },
  {
    id: 'FH-221',
    title: 'Weekly no-show report by clinic',
    about: 'A weekly report lists the visits that were missed at each clinic.',
    label: 'Reports',
    due: 'Nov 27',
    done: 1,
    subtasks: 3,
    points: 3,
    owner: 'ap',
    status: 'todo',
    urgent: false,
  },
  {
    id: 'FH-203',
    title: 'Check in a patient with their date of birth',
    about: 'The front desk confirms who is arriving by asking for their date of birth.',
    label: 'Front desk',
    due: 'Nov 13',
    done: 2,
    subtasks: 3,
    points: 2,
    owner: 'iv',
    status: 'doing',
    urgent: true,
  },
  {
    id: 'FH-207',
    title: 'Block a room for cleaning between visits',
    about: 'A room can be held for ten minutes after a visit so it is cleaned before the next.',
    label: 'Rooms',
    due: 'Nov 16',
    done: 1,
    subtasks: 4,
    points: 5,
    owner: 'tr',
    status: 'doing',
    urgent: false,
  },
  {
    id: 'FH-198',
    title: 'Show the next free slot on the clinic page',
    about: 'The clinic page names the next open appointment so patients can book it at once.',
    label: 'Patient app',
    due: 'Nov 12',
    done: 3,
    subtasks: 3,
    points: 3,
    owner: 'lb',
    status: 'checking',
    urgent: false,
  },
  {
    id: 'FH-190',
    title: 'Export visits as a spreadsheet',
    about: 'Visits for a date range can be downloaded as a spreadsheet.',
    label: 'Reports',
    due: 'Nov 6',
    done: 2,
    subtasks: 2,
    points: 2,
    owner: 'ap',
    status: 'shipped',
    urgent: false,
  },
  {
    id: 'FH-187',
    title: 'Waitlist offers a slot by text',
    about: 'When a slot frees up, the first person on the waitlist is offered it by text.',
    label: 'Patient app',
    due: 'Nov 4',
    done: 4,
    subtasks: 4,
    points: 5,
    owner: 'nh',
    status: 'shipped',
    urgent: true,
  },
];
