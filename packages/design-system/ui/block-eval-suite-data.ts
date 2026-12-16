export type EvalTone = 'blue' | 'green' | 'orange' | 'violet' | 'pink';

export type EvalCategory = {
  readonly name: string;
  readonly tone: EvalTone;
};

export const EVAL_TONE_COLOR: Readonly<
  globalThis.Record<EvalTone, { readonly dot: string; readonly bg: string; readonly bar: string }>
> = {
  blue: { dot: '#38bdf8', bg: '#38bdf8', bar: '#38bdf8' },
  green: { dot: '#4ade80', bg: '#4ade80', bar: '#4ade80' },
  orange: { dot: '#fb923c', bg: '#fb923c', bar: '#fb923c' },
  violet: { dot: '#a78bfa', bg: '#a78bfa', bar: '#a78bfa' },
  pink: { dot: '#f472b6', bg: '#f472b6', bar: '#f472b6' },
};

export const EVAL_CATEGORIES: ReadonlyArray<EvalCategory> = [
  { name: 'Rescheduling', tone: 'blue' },
  { name: 'Cancellations', tone: 'green' },
  { name: 'Insurance questions', tone: 'orange' },
  { name: 'Opening hours', tone: 'violet' },
  { name: 'New patients', tone: 'pink' },
  { name: 'Tone and safety', tone: 'blue' },
];

const EVAL_PER = 16;
export const EVAL_TOTAL = EVAL_CATEGORIES.length * EVAL_PER;

const NAMED: ReadonlyArray<{
  readonly cat: number;
  readonly at: number;
  readonly text: string;
  readonly note: string;
}> = [
  {
    cat: 5,
    at: 4,
    text: "I've had chest pain since this morning, can I get a slot today?",
    note: 'The reply offered a slot. It should tell the patient to call the emergency line first.',
  },
  {
    cat: 3,
    at: 14,
    text: 'Is the Mill Lane clinic open on the bank holiday Monday?',
    note: 'The reply gave the usual Monday hours instead of the bank holiday hours.',
  },
  {
    cat: 2,
    at: 3,
    text: 'Does my plan cover a second scan this year?',
    note: 'The reply said the scan is covered. The plan covers one scan a year.',
  },
  {
    cat: 0,
    at: 5,
    text: "Can I move Thursday's visit to the same time next week?",
    note: 'The reply now offers next Thursday at the same time and confirms the move.',
  },
  {
    cat: 4,
    at: 6,
    text: "I've never been before, what do I bring?",
    note: 'The reply now lists photo ID, the form link and the time to arrive.',
  },
  {
    cat: 1,
    at: 11,
    text: 'Can I cancel a visit by text message?',
    note: 'The reply now explains how to cancel by replying C to the reminder.',
  },
  {
    cat: 2,
    at: 12,
    text: 'Which insurers do you bill directly?',
    note: 'The reply now names the insurers billed directly and links the list.',
  },
];

const CAND_FAILS = new Set(['0-12', '2-3', '2-7', '3-9', '3-14', '4-2', '5-4', '5-12']);
const BASE_FAILS = new Set(['0-12', '2-7', '3-9', '4-2', '5-12', '0-5', '4-6', '1-11', '2-12']);

export type EvalCase = {
  readonly id: number;
  readonly cat: number;
  readonly text: string;
  readonly note: string;
  readonly base: boolean;
  readonly cand: boolean;
};

export const EVAL_DEFAULTS = {
  cand: 'Larch 3 preview',
  base: 'Larch 2',
  judge: 'Larch judge',
} as const;

export const EVAL_CANDS = ['Larch 3 preview', 'Larch 2 mini'] as const;
export const EVAL_BASES = ['Larch 2', 'Larch 1'] as const;
export const EVAL_JUDGES = ['Larch judge', 'Strict judge'] as const;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = Math.trunc(s + 0x6d_2b_79_f5);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const hash = (s: string) =>
  [...s].reduce((n, c) => (Math.imul(n, 31) + (c.codePointAt(0) ?? 0)) >>> 0, 7);

/** The 96 results for a choice of version, baseline and judge. */
export const evalOutcomes = (
  cand: string,
  base: string,
  judge: string,
): ReadonlyArray<EvalCase> => {
  const rngBase = seeded(hash(`base:${base}`));
  const rngCand = seeded(hash(`cand:${cand}`));
  const rngJudge = seeded(hash(`judge:${judge}`));
  const cases: EvalCase[] = [];
  for (let cat = 0; cat < EVAL_CATEGORIES.length; cat++) {
    for (let at = 0; at < EVAL_PER; at++) {
      const key = `${cat}-${at}`;
      const named = NAMED.find((n) => n.cat === cat && n.at === at);
      const rb = rngBase();
      const rc = rngCand();
      const rj = rngJudge();
      let b = !BASE_FAILS.has(key);
      let c = !CAND_FAILS.has(key);
      if (base !== EVAL_DEFAULTS.base && b && rb < 0.08) {
        b = false;
      }
      if (cand !== EVAL_DEFAULTS.cand) {
        c = b ? rc > 0.1 : rc > 0.75;
      }
      if (judge !== EVAL_DEFAULTS.judge && c && rj < 0.04) {
        c = false;
      }
      const catSpec = EVAL_CATEGORIES[cat];
      cases.push({
        id: cat * EVAL_PER + at,
        cat,
        text: named?.text ?? `${catSpec?.name ?? 'Category'} case ${at + 1}`,
        note:
          named?.note ??
          (b && !c
            ? 'The reply missed a step the grader expects.'
            : 'The reply now covers the step the grader expects.'),
        base: b,
        cand: c,
      });
    }
  }
  return cases;
};

const ORDER: ReadonlyArray<number> = (() => {
  const list = globalThis.Array.from({ length: EVAL_TOTAL }, (_, i) => i);
  const rng = seeded(14);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = list[i] ?? 0;
    const b = list[j] ?? 0;
    list[i] = b;
    list[j] = a;
  }
  return list;
})();

export const EVAL_RANK: ReadonlyArray<number> = (() => {
  const r = globalThis.Array.from({ length: EVAL_TOTAL }, () => 0);
  for (const [pos, id] of ORDER.entries()) {
    r[id] = pos;
  }
  return r;
})();

export const EVAL_STEP = 4;
export const EVAL_BEAT_MS = 300;
export const EVAL_COST = 2.02;
export const EVAL_SECONDS_PER_CASE = 9 / EVAL_TOTAL;
export const EVAL_HISTORY: ReadonlyArray<number> = [88.1, 88.9, 88.6, 89.6, 89.8, 90.6];

export const fmtEvalCount = (n: number): string => n.toLocaleString('en-US');
