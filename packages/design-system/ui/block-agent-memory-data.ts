import type { Tone } from '@repo/design-system/ui/agent-kit';

export type Category = {
  readonly id: string;
  readonly tone: Tone;
  /** The name in the menu that picks a category for a new note. */
  readonly add: string;
};

const preferences: Category = { id: 'Preferences', tone: 'blue', add: 'Preference' };

export const CATEGORIES: ReadonlyArray<Category> = [
  preferences,
  { id: 'Work', tone: 'green', add: 'Work' },
  { id: 'People', tone: 'orange', add: 'Person' },
  { id: 'Schedule', tone: 'lilac', add: 'Schedule' },
];

export const categoryOf = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? preferences;

export type Note = {
  readonly id: number;
  readonly cat: string;
  readonly text: string;
  readonly source: string;
};

export const NOTES: ReadonlyArray<Note> = [
  {
    id: 1,
    cat: 'Preferences',
    text: 'Prefers short replies with the booking link at the end.',
    source: 'From a chat on Nov 3',
  },
  {
    id: 2,
    cat: 'Preferences',
    text: 'Writes to patients in a warm, first-name tone.',
    source: 'From a chat on Oct 28',
  },
  {
    id: 3,
    cat: 'Work',
    text: 'Runs the front desk at the Harbour Street clinic.',
    source: 'Added by you on Oct 12',
  },
  {
    id: 4,
    cat: 'Work',
    text: 'Tracks no-shows every Monday for the weekly team meeting.',
    source: 'From a chat on Oct 20',
  },
  {
    id: 5,
    cat: 'People',
    text: 'Dr. Amara Osei sees knee and hip follow-ups.',
    source: 'From a chat on Oct 30',
  },
  {
    id: 6,
    cat: 'People',
    text: 'Lena Brandt covers the desk on Thursday afternoons.',
    source: 'From a chat on Nov 1',
  },
  {
    id: 7,
    cat: 'Schedule',
    text: 'Room 3 is kept free on Wednesdays for physiotherapy.',
    source: 'From a chat on Oct 22',
  },
];

/** What today's chat suggests saving. */
export const SUGGESTION = {
  cat: 'Schedule',
  text: 'Books Friday follow-ups before 11 a.m. when possible.',
};

/** The notes that fill the meter: a sample capacity. */
export const CAPACITY = 28;

/** Beats spent reading the chat before the first word of the note is written. */
export const LEAD = 4;

export const TODAY = 'Added by you today';

/** The notes that show: the filter, then the search words. */
export const visibleNotes = (notes: ReadonlyArray<Note>, filter: string, query: string) => {
  const q = query.trim().toLowerCase();
  return notes.filter(
    (n) =>
      (filter === 'All' || n.cat === filter) &&
      (q === '' || n.text.toLowerCase().includes(q) || n.cat.toLowerCase().includes(q)),
  );
};

export const countOf = (notes: ReadonlyArray<Note>, cat: string) =>
  cat === 'All' ? notes.length : notes.filter((n) => n.cat === cat).length;
