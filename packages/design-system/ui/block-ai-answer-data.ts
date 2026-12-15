import type { AnswerBlock } from '@repo/design-system/ui/block-ai-answer-blocks';
import * as BlockAiAnswerBlocks from '@repo/design-system/ui/block-ai-answer-blocks';

/** A source an answer cites. The dot is a data color with no token. */
export type AnswerSource = {
  readonly n: number;
  /** The line over the title: a site, or a place in the workspace. */
  readonly where: string;
  readonly title: string;
  readonly note: string;
  /** A letter for the stacked mark. */
  readonly initial: string;
  readonly dot: string;
};

const source = (
  n: number,
  where: string,
  title: string,
  note: string,
  initial: string,
  dot: string,
): AnswerSource => ({ n, where, title, note, initial, dot });

export const SOURCES: ReadonlyArray<AnswerSource> = [
  source(
    1,
    'help.fernhill.app',
    'Fernhill cancellation settings',
    'A clinic sets its own cut-off, from 2 to 72 hours before the visit.',
    'H',
    '#51a2ff',
  ),
  source(
    2,
    'clinicpractice.org',
    'Small clinic no-show study, 2025',
    'A 24-hour reminder cut no-shows by a third across 40 clinics.',
    'C',
    '#05df72',
  ),
  source(
    3,
    'patientvoice.net',
    'Fair fees for missed visits',
    'Patients accept a fee they were told about at booking.',
    'P',
    '#ff8904',
  ),
  source(
    4,
    'Fernhill workspace',
    'Harbour Street front desk notes',
    'Most late cancellations come in by phone before 8 am.',
    'F',
    '#a684ff',
  ),
  source(
    5,
    'help.fernhill.app',
    'Waitlist refill rates',
    'A slot offered to the waitlist fills within two hours 7 times in 10.',
    'H',
    '#fb64b6',
  ),
  source(
    6,
    'careboard.example',
    'Care board guidance on charges',
    'Waive fees for illness, bereavement and transport failures.',
    'C',
    '#00bcff',
  ),
];

export type Answer = {
  readonly question: string;
  readonly seconds: number;
  readonly thought: string;
  readonly blocks: ReadonlyArray<AnswerBlock>;
  /** The same answer, with this added for "With more detail". */
  readonly extra: ReadonlyArray<AnswerBlock>;
};

export const MAIN: Answer = {
  question: 'How should a small clinic handle late cancellations?',
  seconds: 1.2,
  thought:
    'Late cancellations cost a clinic the slot. I should compare cut-offs, fees and how fast slots refill, then give one rule the front desk can follow.',
  blocks: [
    {
      kind: 'p',
      runs: [
        'Set one clear cut-off, tell patients at booking, and refill the freed slot fast',
        { cite: 1 },
        '. Most clinics land on 24 hours, which balances fairness with time to rebook',
        { cite: 2 },
        '.',
      ],
    },
    { kind: 'h', text: 'Pick a cut-off and a fee' },
    {
      kind: 'table',
      head: ['Cut-off', 'Fee', 'Refill chance'],
      rows: [
        ['12 hours', '$25', 'Low'],
        ['24 hours', '$40', 'Good'],
        ['48 hours', '$40', 'Best'],
      ],
    },
    {
      kind: 'p',
      runs: [
        'Patients accept a fee they heard about when they booked',
        { cite: 3 },
        '. Waive it for illness or a transport failure',
        { cite: 6 },
        '.',
      ],
    },
    { kind: 'h', text: 'Refill the slot' },
    {
      kind: 'ol',
      items: [
        ['Send a reminder 24 hours ahead with a one-tap cancel link', { cite: 2 }, '.'],
        ['Offer each freed slot to the waitlist at once', { cite: 5 }, '.'],
        ['Let the front desk log phone cancellations before 8 am in one place', { cite: 4 }, '.'],
      ],
    },
    { kind: 'p', runs: ['In Fernhill this is one booking rule', { cite: 1 }, ':'] },
    {
      kind: 'code',
      label: 'Booking rule',
      lines: [
        'cancellation:',
        '  cut_off_hours: 24',
        '  fee: 40',
        '  waive_for: [illness, transport]',
        '  refill_from: waitlist',
      ],
    },
  ],
  extra: [
    {
      kind: 'p',
      runs: [
        'Review the rule every quarter. If refills stay slow, move the cut-off to 48 hours before raising the fee',
        { cite: 5 },
        '.',
      ],
    },
  ],
};

export const RELATED: ReadonlyArray<Answer> = [
  {
    question: 'How much should a late cancellation fee be?',
    seconds: 1.1,
    thought:
      'The fee should cover most of the lost slot without feeling punishing. I should check what clinics charge and what patients accept.',
    blocks: [
      {
        kind: 'p',
        runs: [
          'Keep the fee at about half the visit price, and never above the visit itself',
          { cite: 3 },
          '.',
        ],
      },
      {
        kind: 'ol',
        items: [
          ['Most clinics charge between $25 and $40', { cite: 2 }, '.'],
          ['Say the amount at booking, not afterwards', { cite: 3 }, '.'],
          ['Waive it for illness, bereavement and transport failures', { cite: 6 }, '.'],
        ],
      },
    ],
    extra: [],
  },
  {
    question: 'What should a reminder text say?',
    seconds: 0.9,
    thought:
      'A reminder has to name the time, give the cut-off and make cancelling easy. I should keep it under three lines.',
    blocks: [
      {
        kind: 'p',
        runs: [
          'Name the time, the clinic and the cut-off, then give a one-tap link to move the visit',
          { cite: 2 },
          ':',
        ],
      },
      {
        kind: 'code',
        label: 'Reminder text',
        lines: [
          'Hi Sam, you are booked at Harbour Street on Thursday at 9:15.',
          'Need to move it? Tap the link before 9:15 on Wednesday: fern.example/m/4x7k',
        ],
      },
    ],
    extra: [],
  },
  {
    question: 'How fast does a waitlist refill a slot?',
    seconds: 1,
    thought:
      'Refill speed depends on how soon the slot is offered. I should compare offers made at once with offers made the next day.',
    blocks: [
      {
        kind: 'p',
        runs: [
          'A slot offered to the waitlist at once fills within two hours 7 times in 10',
          { cite: 5 },
          '.',
        ],
      },
      {
        kind: 'p',
        runs: [
          'Offers made the next morning fill far less often, so automate the first offer',
          { cite: 5 },
          '. Most late cancellations arrive by phone before 8 am',
          { cite: 4 },
          '.',
        ],
      },
    ],
    extra: [],
  },
];

const GENERIC: Answer = {
  question: '',
  seconds: 1.3,
  thought:
    'This is a follow-up on the same topic. I should answer from the same six sources and keep it short.',
  blocks: [
    {
      kind: 'p',
      runs: [
        'Start with the cut-off: 24 hours works for most small clinics',
        { cite: 2 },
        '. Tell patients at booking and offer freed slots to the waitlist at once',
        { cite: 5 },
        '.',
      ],
    },
    {
      kind: 'p',
      runs: [
        'Ask the sources a narrower question, such as a fee or a reminder text, for more detail',
        { cite: 1 },
        '.',
      ],
    },
  ],
  extra: [],
};

/** -1: no thread yet. 0: the main answer. 1 to 3: a related question. 4: a typed follow-up. */
export const answerFor = (topic: number, question: string): Answer => {
  if (topic === 0) {
    return MAIN;
  }
  return RELATED[topic - 1] ?? { ...GENERIC, question };
};

export const topicFor = (question: string): number => {
  const q = question.toLowerCase();
  if (/fee|charge|price|cost/u.test(q)) {
    return 1;
  }
  if (/text|message|remind/u.test(q)) {
    return 2;
  }
  if (/waitlist|refill|fill/u.test(q)) {
    return 3;
  }
  return 4;
};

/** The blocks an answer shows in a variant. */
export const blocksOf = (a: Answer, variant: string): ReadonlyArray<AnswerBlock> => {
  const first = a.blocks[0];
  const last = a.blocks.at(-1);
  if (variant === 'short') {
    return a.blocks.length > 2 && first !== undefined && last !== undefined
      ? [first, last]
      : a.blocks.slice(0, 1);
  }
  return variant === 'detail' ? [...a.blocks, ...a.extra] : a.blocks;
};

/** Beats before the first word: the answer reads its sources first. */
export const LEAD = 10;
export const LINK = 'https://fernhill.example/answers/late-cancellations-4xk2';

export const unitsOfAnswer = (topic: number, question: string, variant: string) =>
  BlockAiAnswerBlocks.totalAnswerUnits(blocksOf(answerFor(topic, question), variant));
