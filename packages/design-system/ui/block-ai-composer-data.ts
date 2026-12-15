import type { Block } from '@repo/design-system/ui/block-reply-data';

export type MenuItem = { readonly value: string; readonly hint: string };

const COMMANDS: ReadonlyArray<MenuItem> = [
  { value: '/summarise', hint: "Sum up a patient's last visits" },
  { value: '/draft', hint: 'Write a message to a patient' },
  { value: '/reschedule', hint: 'Find a new time for a booking' },
  { value: '/report', hint: 'Build a report from clinic data' },
];

const PEOPLE: ReadonlyArray<MenuItem> = [
  { value: 'Dr. Amara Osei', hint: 'Physio, Mill Lane' },
  { value: 'Dr. Tomas Varga', hint: 'GP, Harbour Street' },
  { value: 'Priya Nair', hint: 'Patient since 2023' },
  { value: 'Harbour Street', hint: 'Clinic, 4 rooms' },
];

export const SUGGESTIONS = [
  "Summarise Priya Nair's last three visits",
  'Find a Friday slot for a knee follow-up',
  "Draft a running-late text for Dr. Osei's patients",
  'Which rooms sit empty on Wednesday afternoons?',
] as const;

/** What the sample dictation types, the way a speech engine would hand back text. */
export const DICTATED = 'Which patients are waiting for an earlier visit?';

const REPLIES: ReadonlyArray<{ readonly match: RegExp; readonly blocks: ReadonlyArray<Block> }> = [
  {
    match: /summar|visit/iu,
    blocks: [
      {
        kind: 'p',
        runs: ['Priya Nair has had three visits since September, all with Dr. Osei at Mill Lane.'],
      },
      {
        kind: 'ol',
        items: [
          ['Sep 9: first assessment of the left knee, a stretching plan.'],
          ['Oct 2: pain down from 6 to 3, strength work added.'],
          ['Oct 28: walking without a limp, one follow-up booked.'],
        ],
      },
    ],
  },
  {
    match: /slot|friday|knee|resched/iu,
    blocks: [
      { kind: 'p', runs: ['Dr. Osei has two free knee follow-up slots on Friday:'] },
      { kind: 'ol', items: [['9:20 in Room 3, 30 minutes.'], ['11:40 in Room 3, 30 minutes.']] },
      { kind: 'p', runs: ['Say which one to hold and I will offer it to the patient.'] },
    ],
  },
  {
    match: /text|draft|late|message/iu,
    blocks: [
      {
        kind: 'p',
        runs: ['Here is a short message for the patients Dr. Osei is running late for:'],
      },
      {
        kind: 'code',
        label: 'Text message',
        lines: [
          'Hi, Dr. Osei is running about 20 minutes late today.',
          'Your visit is still on. Reply 1 to keep it or 2 to move it.',
        ],
      },
    ],
  },
  {
    match: /room|empty|wednesday/iu,
    blocks: [
      { kind: 'p', runs: ['Three rooms sit empty on Wednesday afternoons:'] },
      {
        kind: 'ol',
        items: [
          ['Room 2, free from 13:00.'],
          ['Room 4, free all afternoon.'],
          ['The family suite, booked only at 16:00.'],
        ],
      },
    ],
  },
];

const FALLBACK: ReadonlyArray<Block> = [
  {
    kind: 'p',
    runs: [
      'I can help with that. I read bookings, rooms and visit notes for the Harbour Street clinic, so tell me which day, room or patient to start with.',
    ],
  },
];

export const replyFor = (prompt: string): ReadonlyArray<Block> =>
  REPLIES.find((r) => r.match.test(prompt))?.blocks ?? FALLBACK;

const leads = { low: 5, medium: 10, high: 18 } as const;

/** How long the assistant "thinks" before the first word, in ticks. */
export const leadFor = (effort: string, thinking: boolean): number =>
  (effort === 'low' || effort === 'high' ? leads[effort] : leads.medium) + (thinking ? 8 : 0);

export type Token = {
  readonly kind: 'command' | 'mention';
  readonly text: string;
  readonly start: number;
};

/** The `/command` or `@mention` being typed, ending at the caret. */
export const tokenAt = (value: string, caret: number): Token | null => {
  const upto = value.slice(0, caret);
  const match = /(^|\s)([/@][^\s]*)$/u.exec(upto);
  const text = match?.[2];
  if (text === undefined) {
    return null;
  }
  return {
    kind: text.startsWith('/') ? 'command' : 'mention',
    text,
    start: upto.length - text.length,
  };
};

export const itemsFor = (token: Token | null): ReadonlyArray<MenuItem> => {
  if (token === null) {
    return [];
  }
  const query = token.text.slice(1).toLowerCase();
  const list = token.kind === 'command' ? COMMANDS : PEOPLE;
  return list.filter((item) => item.value.toLowerCase().replace(/^\//u, '').includes(query));
};
