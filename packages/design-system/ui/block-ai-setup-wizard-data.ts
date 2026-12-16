import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSearchBarData from '@repo/design-system/ui/block-ai-search-bar-data';
import * as BlockColors from '@repo/design-system/ui/block-colors';

export type Source = {
  readonly name: string;
  readonly detail: string;
  readonly letter: string;
  /** The tile of the source and the chip of a citation of it. */
  readonly wash: string;
  readonly ink: string;
};

const tint = (fill: string, ink: string) => ({ wash: BlockColors.withAlpha(fill, 0.2), ink });

export const SOURCES: ReadonlyArray<Source> = [
  {
    name: 'Clinic handbook',
    detail: '42 pages',
    letter: 'C',
    ...tint(BlockAiSearchBarData.blue.fill, BlockAiSearchBarData.blue.ink),
  },
  {
    name: 'Booking rules',
    detail: '18 rules',
    letter: 'B',
    ...tint(BlockColors.hueColors.emerald.fill, BlockColors.hueColors.emerald.ink),
  },
  {
    name: 'Practitioner profiles',
    detail: '12 profiles',
    letter: 'P',
    ...tint(BlockColors.hueColors.violet.fill, BlockColors.hueColors.violet.ink),
  },
  {
    name: 'Price list',
    detail: '36 items',
    letter: 'P',
    ...tint(BlockColors.hueColors.amber.fill, BlockColors.hueColors.amber.ink),
  },
];

/** The data colors of the wizard that the theme has no token for. */
export const WIZARD = {
  /** The current step, the progress bars and the chosen model: Tailwind's blue 400. */
  blue: AgentKit.toneColors.blue.solid,
  blueWash: `${AgentKit.toneColors.blue.solid}33`,
  blueTint: `${AgentKit.toneColors.blue.solid}0d`,
  blueLine: `${AgentKit.toneColors.blue.solid}b3`,
  blueInk: BlockAiSearchBarData.blue.ink,
  /** The assistant's own tile. */
  assistantWash: BlockColors.withAlpha(BlockColors.hueColors.violet.fill, 0.2),
  assistantInk: BlockColors.hueColors.violet.ink,
  /** The Live badge. */
  liveWash: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.2),
  liveInk: BlockColors.hueColors.green.ink,
  /** The word "Synced". */
  synced: AgentKit.toneColors.green.solid,
  /** The shield before each guardrail: accessible dark-surface success ink. */
  shield: 'oklch(0.82 0.14 155)',
} as const;

/** Which sources are synced at the start. */
export const INITIAL_SYNCED = [true, true, false, false] as const;

export const STEPS = ['Connect data', 'Choose behaviour', 'Test it'] as const;

export const MODELS = [
  { id: 'Quick', detail: 'Replies in about a second. Best for simple questions.', ms: 18, lead: 4 },
  {
    id: 'Balanced',
    detail: 'A good answer in a few seconds. Right for most clinics.',
    ms: 34,
    lead: 10,
  },
  {
    id: 'Careful',
    detail: 'Checks each answer against two sources. Slower.',
    ms: 60,
    lead: 22,
  },
] as const;

export const TONES = ['Warm', 'Plain', 'Brief'] as const;

export const GUARDRAILS = [
  {
    id: 'medical',
    label: 'Pass medical questions to staff',
    hint: 'The assistant never gives clinical advice.',
  },
  {
    id: 'prices',
    label: 'Quote prices only from the price list',
    hint: 'No estimates or discounts.',
  },
  {
    id: 'sources',
    label: 'Show sources under every answer',
    hint: 'Patients see where an answer came from.',
  },
] as const;

export const QUESTIONS = [
  'Can I bring my child to my physio visit?',
  'What happens if I am late?',
  'Who can see me on Saturday mornings?',
] as const;

/** Beats a source takes to sync. */
export const SYNC_TICKS = 60;

export const NOT_CONNECTED = -1;
export const SYNCED = -2;

/** How far a sync that began on beat `start` has come, as a percent. */
export const percentOf = (tick: number, start: number) =>
  Math.max(0, Math.min(100, Math.round(((tick - start) / SYNC_TICKS) * 100)));

export const connectedOf = (sync: ReadonlyArray<number>): ReadonlyArray<boolean> =>
  sync.map((s) => s === SYNCED);

// ----- Answers -------------------------------------------------------------------

export type Piece = { readonly t: string } | { readonly c: number };

const wordsOf = (text: string): ReadonlyArray<Piece> =>
  (text.match(/\S+\s*/gu) ?? []).map((t) => ({ t }));
const claim = (text: string, cite: number): ReadonlyArray<Piece> => [...wordsOf(text), { c: cite }];

type Canned = {
  readonly match: RegExp;
  /** The sources the answer needs, by number (1 based). */
  readonly needs: ReadonlyArray<number>;
  readonly warm: ReadonlyArray<Piece>;
  readonly plain: ReadonlyArray<Piece>;
};

const CANNED: ReadonlyArray<Canned> = [
  {
    match: /child|kid|son|daughter/iu,
    needs: [1, 2],
    warm: [
      ...claim('Yes, a parent or guardian is welcome in the room for any physio visit. ', 1),
      ...claim(
        'Children under 12 should stay with an adult the whole time, and the front desk can add a second adult to the booking. ',
        2,
      ),
    ],
    plain: [
      ...claim('A parent or guardian may stay in the room. ', 1),
      ...claim('Children under 12 must stay with an adult. ', 2),
    ],
  },
  {
    match: /late|delay/iu,
    needs: [2, 1],
    warm: [
      ...claim('We hold your slot for 10 minutes. ', 2),
      ...claim(
        'After that we may need to move you to the next free time, which the front desk will offer you. ',
        1,
      ),
    ],
    plain: [
      ...claim('Your slot is held for 10 minutes. ', 2),
      ...claim('After that it may be given to the next patient. ', 1),
    ],
  },
  {
    match: /saturday|weekend/iu,
    needs: [3, 2],
    warm: [
      ...claim('Dr Okafor and Dr Hassan both work Saturday mornings at Harbour Street. ', 3),
      ...claim('Saturday visits book up about a week ahead. ', 2),
    ],
    plain: [
      ...claim('Dr Okafor and Dr Hassan work Saturday mornings. ', 3),
      ...claim('Saturday visits book up a week ahead. ', 2),
    ],
  },
  {
    match: /price|cost|how much|fee/iu,
    needs: [4],
    warm: claim(
      'Prices come from our price list, and the front desk can confirm the price of your exact visit. ',
      4,
    ),
    plain: claim('Prices are on the price list. The front desk confirms the price of a visit. ', 4),
  },
];

const MEDICAL = /pain|medic|diagnos|injur|symptom|treat|dose|prescri/iu;

/** The answer pieces for a patient question, given what is connected and how the assistant is set. */
export function answerFor(
  question: string,
  connected: ReadonlyArray<boolean>,
  tone: number,
  guardrails: ReadonlyArray<boolean>,
): ReadonlyArray<Piece> {
  if (guardrails[0] === true && MEDICAL.test(question)) {
    return wordsOf(
      'That is a medical question, so I have passed it to the staff. A person will reply today. ',
    );
  }
  const canned = CANNED.find((c) => c.match.test(question));
  if (canned === undefined) {
    return wordsOf(
      'I could not find that in the connected sources, so I have passed your question to the front desk. ',
    );
  }
  const missing = canned.needs.filter((n) => connected[n - 1] !== true);
  if (missing.length > 0) {
    const names = missing.map((n) => SOURCES[n - 1]?.name ?? '').join(' and ');
    return wordsOf(
      `I cannot answer that yet. ${names} ${missing.length === 1 ? 'is' : 'are'} not connected. `,
    );
  }
  const pieces = tone === 0 ? canned.warm : canned.plain;
  if (tone === 2) {
    const end = pieces.findIndex((p) => 'c' in p);
    return pieces.slice(0, end + 1);
  }
  return pieces;
}

/** The sources an answer cites, in order of first use. */
export const cites = (pieces: ReadonlyArray<Piece>): ReadonlyArray<number> => [
  ...new Set(pieces.flatMap((p) => ('c' in p ? [p.c] : []))),
];
