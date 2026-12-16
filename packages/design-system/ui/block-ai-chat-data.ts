import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Block, Source } from '@repo/design-system/ui/block-reply-data';

export type Reply = {
  readonly seconds: number;
  readonly thought: string;
  readonly strip: string;
  readonly sources: ReadonlyArray<Source>;
  readonly blocks: ReadonlyArray<Block>;
};

const REPLIES: readonly [Reply, ...Reply[]] = [
  {
    seconds: 4,
    thought:
      "The person wants fewer Monday no-shows at Harbour Street. I should check the reminder settings and last month's no-show list before suggesting changes.",
    strip: 'Read clinic records',
    sources: [
      BlockReplyData.source(1, 'Reminder settings', 'Harbour Street, Settings', 'blue', 'R'),
      BlockReplyData.source(2, 'No-shows in October', 'Reports, Visits', 'green', 'N'),
      BlockReplyData.source(3, 'Room schedule', 'Harbour Street, Rooms', 'orange', 'R'),
    ],
    blocks: [
      {
        kind: 'p',
        runs: [
          'Most Monday no-shows at Harbour Street are early slots booked more than two weeks ahead',
          { cite: 1 },
          '. Patients forget them over the weekend',
          { cite: 2 },
          '.',
        ],
      },
      {
        kind: 'ol',
        items: [
          [
            'Turn on a second reminder 24 hours before each visit in the ',
            { code: 'Reminders' },
            ' settings',
            { cite: 1 },
            '.',
          ],
          [
            'Ask patients to confirm by text. Unconfirmed slots return to the waitlist at 6 pm on Sunday.',
          ],
          ['Move the 8:00 physio block to Room 2, which opens earlier', { cite: 3 }, '.'],
        ],
      },
      {
        kind: 'p',
        runs: [
          'In October these three changes would have touched 31 of the 44 missed visits',
          { cite: 2 },
          '.',
        ],
      },
    ],
  },
  {
    seconds: 2,
    thought:
      'The person wants a short message for a patient whose visit moved. I should look up the booking, then keep the message to three lines.',
    strip: 'Looked up the booking',
    sources: [
      BlockReplyData.source(1, 'Booking, Thursday 10:15', 'Harbour Street, Bookings', 'blue', 'B'),
      BlockReplyData.source(2, "Dr. Osei's calendar", 'Harbour Street, Calendar', 'green', 'C'),
    ],
    blocks: [
      { kind: 'p', runs: ['Here is a message you can send to the patient', { cite: 1 }, ':'] },
      {
        kind: 'code',
        label: 'Text message',
        lines: [
          'Hi Priya, Dr. Osei is running late on Thursday,',
          'so we moved your visit to 10:40 in Room 3.',
          'Reply 1 to keep it or 2 to pick another time.',
        ],
      },
      {
        kind: 'p',
        runs: [
          'Dr. Osei has two free slots on Friday morning if the patient prefers another day',
          { cite: 2 },
          '.',
        ],
      },
    ],
  },
  {
    seconds: 3,
    thought:
      'The person wants to know which rooms are free this week. I should read the room calendar and report the gaps by day.',
    strip: 'Checked the room calendar',
    sources: [
      BlockReplyData.source(1, 'Room calendar, this week', 'Harbour Street, Rooms', 'blue', 'R'),
      BlockReplyData.source(2, 'Standing room holds', 'Harbour Street, Settings', 'orange', 'S'),
    ],
    blocks: [
      { kind: 'p', runs: ['Three rooms sit empty on Wednesday afternoons', { cite: 1 }, ':'] },
      {
        kind: 'ol',
        items: [
          ['Room 2 is free from 13:00 to 17:30', { cite: 1 }, '.'],
          ['Room 4 is free all afternoon', { cite: 1 }, '.'],
          ['The family suite is booked only at 16:00', { cite: 1 }, '.'],
        ],
      },
      {
        kind: 'p',
        runs: ['Room 3 stays held for physiotherapy every Wednesday', { cite: 2 }, '.'],
      },
    ],
  },
];

/** The sample a new question gets: by what it asks about, else the next in turn. */
export const replyFor = (question: string, asked: number): number => {
  const q = question.toLowerCase();
  if (/late|text|message|sms/u.test(q)) {
    return 1;
  }
  if (/room|free|empty|space/u.test(q)) {
    return 2;
  }
  if (/no-?show|monday|remind|miss/u.test(q)) {
    return 0;
  }
  return asked % REPLIES.length;
};

/** Ticks of "Thinking" before the first word arrives. */
export const LEAD = 14;

/** How many units of the reply have arrived: its first words by tick, all of it once finished. */
export const arrived = (
  live: { readonly tick: number } | null,
  shown: number,
  units: number,
): number => {
  if (live !== null) {
    return Math.max(0, live.tick - LEAD);
  }
  return shown < 0 ? units : shown;
};

export const unitsOf = (reply: number) => BlockReplyData.totalUnits(REPLIES[reply]?.blocks ?? []);
export const replyAt = (reply: number): Reply => REPLIES[reply] ?? REPLIES[0];

export type Turn = {
  readonly id: number;
  readonly q: string;
  readonly reply: number;
  /** Units of the reply on screen; -1 once it is all there. */
  readonly shown: number;
  readonly rating: '' | 'up' | 'down';
  readonly thought: boolean;
  readonly sources: boolean;
  readonly lit: number;
  readonly stopped: boolean;
};

export const doneTurn = (id: number, q: string, reply: number): Turn => ({
  id,
  q,
  reply,
  shown: -1,
  rating: '',
  thought: false,
  sources: false,
  lit: 0,
  stopped: false,
});

export type Chat = {
  readonly id: string;
  readonly title: string;
  readonly turns: ReadonlyArray<Turn>;
};

export const initialChats = (): ReadonlyArray<Chat> => [
  {
    id: 'no-shows',
    title: 'Monday no-shows',
    turns: [doneTurn(1, 'How do we cut Monday no-shows at Harbour Street?', 0)],
  },
  {
    id: 'running-late',
    title: 'Running late message',
    turns: [doneTurn(2, "Write a running-late text for Dr. Osei's patients.", 1)],
  },
  {
    id: 'rooms',
    title: 'Room use this week',
    turns: [doneTurn(3, 'Which rooms sit empty on Wednesday afternoons?', 2)],
  },
];
