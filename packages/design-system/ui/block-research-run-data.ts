import type { Tone } from '@repo/design-system/ui/agent-kit';

export type ResearchSource = {
  readonly title: string;
  readonly kind: string;
  readonly tone: Tone;
};

/** Sources are numbered once; an answer cites them by that number. */
export const SOURCES: ReadonlyArray<ResearchSource> = [
  { title: 'Booking log, Harbour Street', kind: 'Bookings', tone: 'blue' },
  { title: 'Booking log, Mill Lane', kind: 'Bookings', tone: 'green' },
  { title: 'Replies to reminder texts', kind: 'Messages', tone: 'orange' },
  { title: 'Front desk notes', kind: 'Notes', tone: 'violet' },
  { title: 'Waitlist report, October', kind: 'Report', tone: 'pink' },
  { title: 'Clinic fee policy', kind: 'Document', tone: 'amber' },
];

export type ResearchStep = {
  readonly label: string;
  readonly metric: string;
  /** The sources this search reads, by number. */
  readonly sources: ReadonlyArray<number>;
};

/** A piece of an answer: some words, or the citation chips that close a claim. */
type AnswerPiece = { readonly t: string } | { readonly c: ReadonlyArray<number> };

export type ResearchRunData = {
  readonly question: string;
  readonly steps: ReadonlyArray<ResearchStep>;
  readonly answer: ReadonlyArray<AnswerPiece>;
};

/** A claim and the sources behind it, split into one piece per word, then the chips. */
const claim = (text: string, ...cites: ReadonlyArray<number>): ReadonlyArray<AnswerPiece> => [
  ...(text.match(/\S+\s*/gu) ?? []).map((t) => ({ t })),
  { c: cites },
];

const MAIN_RUN: ResearchRunData = {
  question: 'Why do Harbour Street and Mill Lane lose so many bookings to late cancellations?',
  steps: [
    {
      label: 'Late cancellations by clinic, last 90 days',
      metric: '412 bookings',
      sources: [1, 2],
    },
    { label: 'Reasons patients gave when they cancelled', metric: '1,086 replies', sources: [3] },
    { label: 'When reminder texts reached patients', metric: '2,240 texts', sources: [4] },
    { label: 'Freed slots refilled from the waitlist', metric: '318 slots', sources: [5] },
    { label: 'Cancellation fee rules at each clinic', metric: '4 pages', sources: [6] },
  ],
  answer: [
    ...claim(
      'Both clinics lose about one booking in nine to a late cancellation, against one in sixteen at the other clinics. ',
      1,
      2,
    ),
    ...claim(
      'Most of them come on Monday mornings, when the reminder text reaches the patient less than a day before the visit. ',
      3,
    ),
    ...claim(
      'Mill Lane patients often say they could not get time off work, and the front desk notes show few evening slots there. ',
      4,
    ),
    ...claim(
      'Harbour Street refills only a third of freed slots from its waitlist, so a cancellation usually becomes an empty room. ',
      5,
    ),
    ...claim(
      'Neither clinic charges a fee for cancelling more than 12 hours ahead, while the others set the line at 24 hours. ',
      6,
    ),
  ],
};

/** Follow-up questions, offered as chips once a run is done. */
export const FOLLOW_UPS: ReadonlyArray<ResearchRunData> = [
  {
    question: 'What would earlier reminder texts change?',
    steps: [
      { label: 'Cancellations by hours of notice', metric: '412 bookings', sources: [1, 2] },
      { label: 'Replies to reminders, by send time', metric: '2,240 texts', sources: [3] },
    ],
    answer: [
      ...claim(
        'A text sent on Sunday morning instead of Sunday evening gives patients a full day to reply. ',
        3,
      ),
      ...claim(
        'Slots freed that early have time to be refilled from the waitlist before Monday opens. ',
        1,
        5,
      ),
    ],
  },
  {
    question: 'How many evening slots does Mill Lane need?',
    steps: [
      {
        label: 'Requests for visits after 5 pm at Mill Lane',
        metric: '187 requests',
        sources: [4],
      },
      { label: 'Room use after 5 pm, Mill Lane', metric: '42 evenings', sources: [2] },
    ],
    answer: [
      ...claim('Patients asked for 187 visits after 5 pm last quarter, about 14 a week. ', 4),
      ...claim('Two rooms open until 8 pm on three evenings would cover them. ', 2),
    ],
  },
  {
    question: 'Should both clinics move the fee line to 24 hours?',
    steps: [
      { label: 'Cancellation fee rules at each clinic', metric: '4 pages', sources: [6] },
      {
        label: 'Cancellations inside 24 hours, by clinic',
        metric: '412 bookings',
        sources: [1, 2],
      },
      { label: 'How often the fee was waived', metric: '37 notes', sources: [4] },
    ],
    answer: [
      ...claim(
        'Moving to 24 hours would match the other clinics and cover most of the late cancellations. ',
        6,
        1,
      ),
      ...claim(
        'Front desk notes say staff often waive the fee, so the rule alone may change little. ',
        4,
      ),
    ],
  },
];

const generalRun = (question: string): ResearchRunData => ({
  question,
  steps: [
    { label: 'Bookings that match the question', metric: '412 bookings', sources: [1, 2] },
    { label: 'Notes that mention it', metric: '68 notes', sources: [4] },
  ],
  answer: [
    ...claim(
      'The sources point the same way: late cancellations cluster on Monday mornings and where evening slots are few. ',
      1,
      2,
    ),
    ...claim('The front desk notes say the same, and they suggest where to look next. ', 4),
  ],
});

const answerFor = (text: string): ResearchRunData => {
  const q = text.toLowerCase();
  if (/remind|text/u.test(q)) {
    return { ...(FOLLOW_UPS[0] ?? MAIN_RUN), question: text };
  }
  if (/evening|slot|after 5/u.test(q)) {
    return { ...(FOLLOW_UPS[1] ?? MAIN_RUN), question: text };
  }
  if (/fee|24|policy/u.test(q)) {
    return { ...(FOLLOW_UPS[2] ?? MAIN_RUN), question: text };
  }
  return generalRun(text);
};

export function currentRun(which: number, typed: string): ResearchRunData {
  if (which < 0) {
    return MAIN_RUN;
  }
  return FOLLOW_UPS[which] ?? answerFor(typed);
}

const STEP_TICKS = 22;
const ANSWER_LEAD = 6;
export const TICK_MS = 30;

const answerStart = (run: ResearchRunData) => (run.steps.length - 1) * STEP_TICKS + ANSWER_LEAD;
export const totalTicks = (run: ResearchRunData) => answerStart(run) + run.answer.length;
export const stepsDone = (run: ResearchRunData, tick: number) =>
  Math.min(run.steps.length, Math.floor(tick / STEP_TICKS));
export const shownPieces = (run: ResearchRunData, tick: number) =>
  run.answer.slice(0, Math.max(0, tick - answerStart(run)));
export const secondsAt = (tick: number) => Math.floor((tick * TICK_MS) / 1000);

export const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export const sourcesRead = (run: ResearchRunData, done: number): ReadonlyArray<number> => {
  const read = new Set<number>();
  for (const s of run.steps.slice(0, done)) {
    for (const n of s.sources) {
      read.add(n);
    }
  }
  return [...read].toSorted((a, b) => a - b);
};

export const citedSources = (run: ResearchRunData): ReadonlyArray<number> => {
  const seen = new Set<number>();
  for (const p of run.answer) {
    if ('c' in p) {
      for (const n of p.c) {
        seen.add(n);
      }
    }
  }
  return [...seen].toSorted((a, b) => a - b);
};

export const plainAnswer = (run: ResearchRunData) =>
  run.answer
    .map((p) => ('t' in p ? p.t : ` [${p.c.join(', ')}] `))
    .join('')
    .replaceAll(/\s+/gu, ' ')
    .replaceAll(' [', ' [')
    .trim();
