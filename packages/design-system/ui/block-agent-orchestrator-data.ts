import * as AgentKit from '@repo/design-system/ui/agent-kit';
import type { Tone } from '@repo/design-system/ui/agent-kit';
import type { IconOptions } from '@repo/design-system/ui/options';
import { Match } from 'effect';
import { BookOpen, Calendar, Database, Mail, Users } from 'lucide';

export type WorkerDef = {
  readonly name: string;
  readonly tone: Tone;
  readonly icon: IconOptions['icon'];
  /** How many beats the worker needs. */
  readonly dur: number;
  /** Tokens the worker uses in all. */
  readonly total: number;
  readonly steps: ReadonlyArray<string>;
  readonly result: string;
};

export const GOAL = 'Prepare the winter flu clinic at all five Fernhill sites';

export const WORKERS: ReadonlyArray<WorkerDef> = [
  {
    name: 'Check vaccine stock at each site',
    tone: 'blue',
    icon: Database,
    dur: 6,
    total: 5040,
    steps: ['Reading stock counts', 'Comparing with last winter', 'Listing the shortfall'],
    result: '400 doses to reorder, split between Northgate and The Quay.',
  },
  {
    name: 'Open Saturday sessions in the diary',
    tone: 'green',
    icon: Calendar,
    dur: 7,
    total: 5400,
    steps: ['Reading clinic hours', 'Adding visit slots', 'Checking room clashes'],
    result: '20 Saturday sessions with 640 slots, from 5 December.',
  },
  {
    name: 'Assign nurses to each session',
    tone: 'orange',
    icon: Users,
    dur: 5,
    total: 2700,
    steps: ['Reading the staff rota', 'Matching nurses to sessions', 'Checking weekly hours'],
    result: 'Every session has two nurses and no one is over hours.',
  },
  {
    name: 'Invite eligible patients',
    tone: 'violet',
    icon: Mail,
    dur: 9,
    total: 8640,
    steps: ['Finding eligible patients', 'Writing the invitation', 'Queuing the emails'],
    result: '1,840 invitations queued for Monday morning.',
  },
  {
    name: 'Write the front desk briefing',
    tone: 'pink',
    icon: BookOpen,
    dur: 5,
    total: 2340,
    steps: ['Reading the clinic plan', 'Writing one page per site', 'Saving to Shared files'],
    result: 'A one-page briefing for each site is in Shared files.',
  },
];

const SUMMARY =
  'The winter flu clinic is ready to open on Saturday 5 December. Vaccine stock is short by 400 doses, now on order for Northgate and The Quay. Twenty sessions with 640 slots are open, with two nurses on each. 1,840 invitations are queued for Monday morning, and every front desk has a one-page briefing in Shared files.';
export const SUMMARY_WORDS = AgentKit.tokenize(SUMMARY);

export const PLAN_BEATS = 4;
export const WORDS_PER_BEAT = 4;
export const WORKER_RATE = 8e-5;
export const LEAD_RATE = 3e-4;

export type Phase = 'idle' | 'planning' | 'working' | 'merging' | 'done' | 'stopped';
type WorkerState = 'waiting' | 'working' | 'done' | 'stopped';
export type Work = { readonly state: WorkerState; readonly p: number; readonly tokens: number };

export const FRESH: ReadonlyArray<Work> = WORKERS.map(() => ({
  state: 'waiting',
  p: 0,
  tokens: 0,
}));

/** A lead that is planning, working or merging is running. */
export const isLive = (phase: Phase) =>
  phase === 'planning' || phase === 'working' || phase === 'merging';

/** Start waiting workers, in order, while a slot is free. */
export const startFree = (works: ReadonlyArray<Work>, limit: number): ReadonlyArray<Work> => {
  let busy = works.filter((w) => w.state === 'working').length;
  return works.map((w): Work => {
    if (w.state !== 'waiting' || busy >= limit) {
      return w;
    }
    busy += 1;
    return { state: 'working', p: 0, tokens: 0 };
  });
};

export type StepState = 'done' | 'now' | 'next';

/** The word a screen reader hears after a step. */
export const stepWord: Readonly<globalThis.Record<StepState, string>> = {
  done: 'done',
  now: 'running',
  next: 'not started',
};

/** What a worker row shows: its status word, its line of detail and the state of each step. */
export const workerView = (def: WorkerDef, st: Work) => {
  const idx = Math.min(def.steps.length - 1, Math.floor((st.p / def.dur) * def.steps.length));
  const sub = Match.value(st.state).pipe(
    Match.when('done', () => def.result),
    Match.when('working', () => def.steps[idx] ?? ''),
    Match.when('stopped', () => 'Stopped before it finished'),
    Match.when('waiting', () => 'Waiting for a free worker'),
    Match.exhaustive,
  );
  const status = { done: 'Done', working: 'Working', stopped: 'Stopped', waiting: 'Waiting' }[
    st.state
  ];
  const stepState = (s: number): StepState => {
    if (st.state === 'done') {
      return 'done';
    }
    if (s < idx && (st.state === 'working' || st.state === 'stopped')) {
      return 'done';
    }
    return st.state === 'working' && s === idx ? 'now' : 'next';
  };
  return { sub, status, stepState };
};

/** The lead's line of status under its name. */
export const leadStatus = (phase: Phase, works: ReadonlyArray<Work>, t: number) => {
  const working = works.filter((w) => w.state === 'working').length;
  const waiting = works.filter((w) => w.state === 'waiting').length;
  const doneCount = works.filter((w) => w.state === 'done').length;
  return Match.value(phase).pipe(
    Match.when('idle', () => 'Ready to plan'),
    Match.when('planning', () => 'Writing the plan'),
    Match.when('working', () => `${working} working, ${waiting} waiting`),
    Match.when('merging', () => 'Merging the results'),
    Match.when('done', () => `Done in ${t}s`),
    Match.when('stopped', () => `Stopped, ${doneCount} of ${WORKERS.length} workers done`),
    Match.exhaustive,
  );
};
