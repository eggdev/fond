import { simulator } from '@repo/application/ui/gallery-simulator';
import * as AiModels from '@repo/design-system/fixtures/ai-models';
import * as ModelArena from '@repo/design-system/fixtures/model-arena';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** Canned answers for the sample server: three ways to answer each kind of prompt. */
const ANSWERS: ReadonlyArray<{ readonly match: RegExp; readonly answers: ReadonlyArray<string> }> =
  [
    {
      match: /remind|miss|no-?show/iu,
      answers: [
        'Hi Sam, we missed you at Mill Lane on Tuesday. Your knee plan works best without gaps, so we kept a slot for you on Friday at 9:20 with Dr. Osei. Reply YES to take it, or tap the link to pick another time. If something came up, no need to explain, we are glad to help you get back on track.',
        'Hello Sam. You missed your physio visit on Tuesday. Please book again soon to keep your recovery on track. The next free slot is Friday at 9:20. Reply YES to book it.',
        'Hi Sam, it is the Mill Lane clinic. We did not see you on Tuesday and hope all is well. A short break can slow a knee recovery, so a Friday 9:20 slot is on hold for you. Reply YES to keep it, or call us to find a time that suits you.',
      ],
    },
    {
      match: /fee|cancel/iu,
      answers: [
        'A visit cancelled within 24 hours leaves a slot we cannot refill, so we charge a $40 fee to cover it. We waive the fee when illness or a transport failure kept you away, so just tell us what happened.',
        'Our late cancellation fee is $40 and applies when a visit is cancelled less than 24 hours ahead. It is waived for illness and emergencies.',
        'Late cancellations keep another patient from getting that time, so visits cancelled under 24 hours ahead carry a $40 fee. If you could not help it, reply and we will take the fee off.',
      ],
    },
    {
      match: /room|clinician|plan/iu,
      answers: [
        'Close Room 4 and the family suite, and move the day to Rooms 1 to 3. Keep Room 2 for the physio follow-ups since its table is already set. Start the first visits at 8:30 in Room 1 so the front desk can reshuffle by noon.',
        'Use Rooms 1 and 2 only. Group the long assessments in the morning in Room 1 and the quick follow-ups in Room 2 after lunch. Leave the other rooms locked and the cleaning slots open.',
        'With two clinicians out, three rooms are enough. Put the physio visits in Room 2, the GP checks in Room 1 and keep Room 3 as an overflow room for walk-ins. Review the plan at 11:00 in case a clinician returns early.',
      ],
    },
  ];

const GENERIC: ReadonlyArray<string> = [
  'Here is a short draft: thank the patient, say what changed in one sentence, and offer two times to rebook. Keep it under 40 words and end with a single clear action.',
  'I would keep this brief and friendly. Name the clinic, state the one thing the patient needs to do, and give a phone number for anything else.',
  'A good version states the fact first, then the next step, then who to call. Skip the apology unless the clinic made the mistake.',
];

/** The two models behind answers A and B, round by round. */
const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['juniper-3', 'larch-flash'],
  ['moss-2', 'larch-pro'],
  ['juniper-3-mini', 'juniper-3'],
  ['larch-flash', 'moss-2'],
  ['larch-pro', 'juniper-3-mini'],
];

/** Ticks before the first word, per model: the quick ones answer sooner. */
const leadOf = (id: string) => {
  if (id === 'larch-flash' || id === 'juniper-3-mini') {
    return 4;
  }
  return id === 'juniper-3' ? 8 : 6;
};

/** Points a vote moves between the two models. */
const SWING = 12;
/** The time between two words of a streamed answer. */
const ARENA_WORD_MS = 46;

const words = (text: string): ReadonlyArray<string> => text.match(/\s*\S+\s*/gu) ?? [];

const answersFor = (prompt: string) =>
  ANSWERS.find((p) => p.match.test(prompt))?.answers ?? GENERIC;

/** The model and the full text of one side of round `number`. */
const sideOf = (prompt: string, number: number, side: 0 | 1) => {
  const pair = PAIRS[number % PAIRS.length] ?? ['juniper-3', 'larch-flash'];
  const variants = answersFor(prompt);
  return { modelId: pair[side], full: variants[(number + side) % variants.length] ?? '' };
};

const status = Schema.Literals(['thinking', 'writing', 'done', 'stopped', 'error']);
const Answer = Schema.Struct({ modelId: Schema.String, text: Schema.String, status });
const vote = Schema.Literals(['a', 'b', 'tie']);

/** What the arena sample asks its stand-in server. */
export const ArenaIntent = UiSchema.TaggedEnum({
  Run: { prompt: Schema.String },
  Tick: {},
  Stop: {},
  Vote: { vote },
  NextRound: {},
});

const ArenaData = Schema.Struct({
  round: Schema.NullOr(Schema.Struct({ prompt: Schema.String, a: Answer, b: Answer })),
  vote: Schema.NullOr(vote),
  standings: Schema.Array(
    Schema.Struct({ modelId: Schema.String, rating: Schema.Number, votes: Schema.Number }),
  ),
  /** The round's number: it picks the pair of models and the answers. */
  number: Schema.Number,
  tick: Schema.Number,
});
type Data = typeof ArenaData.Type;
type AnswerData = typeof Answer.Type;

const streaming = (a: AnswerData) => a.status === 'thinking' || a.status === 'writing';

/** One side of the round at `tick`: thinking for its lead, then a word a tick, then done. */
const stepped = (prompt: string, number: number, side: 0 | 1, tick: number, now: AnswerData) => {
  if (!streaming(now)) {
    return now;
  }
  const { modelId, full } = sideOf(prompt, number, side);
  const all = words(full);
  const shown = Math.max(0, Math.min(all.length, tick - leadOf(modelId)));
  let next: AnswerData['status'] = 'writing';
  if (tick <= leadOf(modelId)) {
    next = 'thinking';
  } else if (shown >= all.length) {
    next = 'done';
  }
  return { modelId, text: all.slice(0, shown).join('').trimEnd(), status: next };
};

const voted = (data: Data, choice: typeof vote.Type): Data => {
  const { round } = data;
  if (round === null) {
    return data;
  }
  const rating = (id: string) => data.standings.find((s) => s.modelId === id)?.rating ?? 1200;
  const delta = (id: string, other: string) => {
    if (choice === 'tie') {
      return Math.round((rating(other) - rating(id)) / 8);
    }
    return (choice === 'a') === (id === round.a.modelId) ? SWING : -SWING;
  };
  return {
    ...data,
    vote: choice,
    standings: data.standings.map((s) => {
      if (s.modelId === round.a.modelId) {
        return { ...s, rating: s.rating + delta(s.modelId, round.b.modelId), votes: s.votes + 1 };
      }
      if (s.modelId === round.b.modelId) {
        return { ...s, rating: s.rating + delta(s.modelId, round.a.modelId), votes: s.votes + 1 };
      }
      return s;
    }),
  };
};

/**
 * The server answers both models a word every 46 ms after each model's own
 * thinking time, takes a vote in 400 ms and moves the ratings by 12 points.
 */
export const arenaSample = simulator({
  name: 'GalleryBlockModelArena',
  data: ArenaData,
  intent: ArenaIntent,
  delayMs: (intent) => {
    if (intent._tag === 'Tick') {
      return ARENA_WORD_MS;
    }
    return intent._tag === 'Vote' ? 400 : 200;
  },
  asked: (data, intent) =>
    ArenaIntent.match(intent, {
      Run: ({ prompt }) => {
        const number = data.round === null ? data.number : data.number + 1;
        const blank = (side: 0 | 1): AnswerData => ({
          modelId: sideOf(prompt, number, side).modelId,
          text: '',
          status: 'thinking',
        });
        return {
          ...data,
          number,
          tick: 0,
          vote: null,
          round: { prompt, a: blank(0), b: blank(1) },
        };
      },
      Tick: () => data,
      Stop: () =>
        data.round === null
          ? data
          : {
              ...data,
              round: {
                ...data.round,
                a: streaming(data.round.a)
                  ? { ...data.round.a, status: 'stopped' as const }
                  : data.round.a,
                b: streaming(data.round.b)
                  ? { ...data.round.b, status: 'stopped' as const }
                  : data.round.b,
              },
            },
      Vote: () => data,
      NextRound: () => ({ ...data, round: null, vote: null, number: data.number + 1 }),
    }),
  answer: (data, intent) => {
    const { round } = data;
    if (round === null || (intent._tag !== 'Run' && intent._tag !== 'Tick')) {
      return { data: intent._tag === 'Vote' ? voted(data, intent.vote) : data };
    }
    const tick = data.tick + 1;
    const next = {
      ...round,
      a: stepped(round.prompt, data.number, 0, tick, round.a),
      b: stepped(round.prompt, data.number, 1, tick, round.b),
    };
    const more = streaming(next.a) || streaming(next.b);
    return { data: { ...data, tick, round: next }, ...(more ? { next: ArenaIntent.Tick() } : {}) };
  },
});

export const arenaInitial: typeof arenaSample.spec.props.Type = {
  initial: { round: null, vote: null, standings: ModelArena.ARENA_STANDINGS, number: 0, tick: 0 },
};

/** The domain copy and the sample data every state of the gallery page shares. */
export const arenaData = {
  title: 'Model arena',
  subtitle: 'Staff votes, this month',
  models: AiModels.AI_MODELS,
  standings: ModelArena.ARENA_STANDINGS,
  presets: ModelArena.ARENA_PRESETS,
  defaultPrompt: ModelArena.ARENA_PRESETS[0]?.prompt ?? '',
  empty: { title: 'No votes yet', description: 'Run a prompt and vote to start the leaderboard.' },
};
