import type { IconOptions } from '@repo/design-system/ui/options';
import { File, Pencil, Search, ShieldCheck, Sparkles, SquareTerminal } from 'lucide';

export type Phase = 'running' | 'waiting' | 'writing' | 'done' | 'stopped' | 'rejected';

export type Step = {
  readonly icon: IconOptions['icon'];
  readonly doing: string;
  readonly did: string;
  readonly detail: string;
  /** How long it takes, in tenths of a second. */
  readonly dur: number;
  readonly input: string;
  readonly output: string;
};

export const STEPS: ReadonlyArray<Step> = [
  {
    icon: Sparkles,
    doing: 'Planning',
    did: 'Planned',
    detail: 'the change',
    dur: 13,
    input: 'Offer a waitlist when a clinic day is full.',
    output:
      '1. Find where full days are decided.\n2. Add a waitlist entry type.\n3. Show a join button on full days.',
  },
  {
    icon: File,
    doing: 'Reading',
    did: 'Read',
    detail: 'src/booking/slots.ts',
    dur: 9,
    input: 'read_file src/booking/slots.ts',
    output: '58 lines. isDayFull is true when no room has a free slot.',
  },
  {
    icon: Search,
    doing: 'Searching for',
    did: 'Searched for',
    detail: 'isDayFull',
    dur: 11,
    input: 'search "isDayFull"',
    output: '3 matches: slots.ts, day-picker.tsx and day-picker.test.tsx.',
  },
  {
    icon: File,
    doing: 'Reading',
    did: 'Read',
    detail: 'src/booking/day-picker.tsx',
    dur: 8,
    input: 'read_file src/booking/day-picker.tsx',
    output: '96 lines. A full day renders as a disabled cell with no next step.',
  },
  {
    icon: Pencil,
    doing: 'Drafting',
    did: 'Drafted',
    detail: '2 file changes',
    dur: 15,
    input: 'Plan items 2 and 3, using the two files above.',
    output: 'slots.ts +14 -1, day-picker.tsx +17 -3.',
  },
  {
    icon: Pencil,
    doing: 'Writing',
    did: 'Wrote',
    detail: '2 files',
    dur: 9,
    input: 'write slots.ts, day-picker.tsx',
    output: '2 files saved on branch waitlist-full-days.',
  },
  {
    icon: SquareTerminal,
    doing: 'Running',
    did: 'Ran',
    detail: 'bun test booking',
    dur: 17,
    input: 'bun test booking',
    output: '18 tests passed in 1.2s.',
  },
  {
    icon: ShieldCheck,
    doing: 'Checking',
    did: 'Checked',
    detail: 'types and lint',
    dur: 6,
    input: 'tsc --noEmit && lint src/booking',
    output: 'No type errors. No lint warnings.',
  },
];

/** Steps up to this index run before the approval; the rest run after it. */
const DRAFT = 4;

const cumulative = (): ReadonlyArray<number> => {
  const out: number[] = [];
  let sum = 0;
  for (const s of STEPS) {
    sum += s.dur;
    out.push(sum);
  }
  return out;
};

const ends = cumulative();
const starts = ends.map((e, i) => e - (STEPS[i]?.dur ?? 0));
export const APPROVAL_AT = ends[DRAFT] ?? 0;
export const TOTAL = ends.at(-1) ?? 0;
/** Beats the pull request takes to open. */
export const PR_BEATS = 8;
/** The recap row that opens the list of steps once the run is done. */
export const RECAP = 99;

type DiffLine = {
  readonly n: number;
  readonly kind: 'ctx' | 'add' | 'del';
  readonly text: string;
};

export type FileChange = {
  readonly name: string;
  readonly path: string;
  readonly adds: number;
  readonly dels: number;
  readonly lines: ReadonlyArray<DiffLine>;
};

export const FILES: ReadonlyArray<FileChange> = [
  {
    name: 'slots.ts',
    path: 'src/booking/slots.ts',
    adds: 14,
    dels: 1,
    lines: [
      { n: 41, kind: 'ctx', text: 'export function isDayFull(day: ClinicDay) {' },
      { n: 42, kind: 'ctx', text: '  return day.rooms.every((room) => room.free === 0);' },
      { n: 43, kind: 'ctx', text: '}' },
      { n: 44, kind: 'ctx', text: '' },
      { n: 45, kind: 'del', text: 'export type Entry = Booking;' },
      { n: 45, kind: 'add', text: 'export type Entry = Booking | WaitlistEntry;' },
      { n: 46, kind: 'add', text: '' },
      {
        n: 47,
        kind: 'add',
        text: 'export function joinWaitlist(day: ClinicDay, patient: Patient) {',
      },
      { n: 48, kind: 'add', text: '  const place = day.waitlist.length + 1;' },
      { n: 49, kind: 'add', text: '  return { kind: "waitlist", patient, place } as const;' },
      { n: 50, kind: 'add', text: '}' },
    ],
  },
  {
    name: 'day-picker.tsx',
    path: 'src/booking/day-picker.tsx',
    adds: 17,
    dels: 3,
    lines: [
      { n: 86, kind: 'ctx', text: 'function DayCell({ day }: { day: ClinicDay }) {' },
      { n: 87, kind: 'ctx', text: '  const full = isDayFull(day);' },
      { n: 88, kind: 'del', text: '  if (full) return <Cell disabled>Full</Cell>;' },
      { n: 88, kind: 'add', text: '  if (full) {' },
      { n: 89, kind: 'add', text: '    return (' },
      { n: 90, kind: 'add', text: '      <Cell>' },
      { n: 91, kind: 'add', text: '        <Button onClick={() => joinWaitlist(day, patient)}>' },
      { n: 92, kind: 'add', text: '          Join the waitlist' },
      { n: 93, kind: 'add', text: '        </Button>' },
      { n: 94, kind: 'add', text: '      </Cell>' },
      { n: 95, kind: 'add', text: '    );' },
      { n: 96, kind: 'add', text: '  }' },
      { n: 97, kind: 'ctx', text: '  return <Cell>{day.label}</Cell>;' },
      { n: 98, kind: 'ctx', text: '}' },
    ],
  },
];

/** The dot of the status line is a data color, and its label is what the run is doing. */
export const STATUS: Readonly<
  globalThis.Record<Phase, { readonly label: string; readonly dot: string }>
> = {
  running: { label: 'Working', dot: '#50a2ff' },
  waiting: { label: 'Waiting for you', dot: '#ffd230' },
  writing: { label: 'Writing', dot: '#50a2ff' },
  done: { label: 'Done', dot: '#05df72' },
  stopped: { label: 'Stopped', dot: '' },
  rejected: { label: 'Stopped', dot: '' },
};

/** Colors of added and removed lines, and of the +n and -n counts. */
export const DIFF = {
  addFill: '#00c95126',
  delFill: '#fa2d3733',
  addInk: 'var(--success-fg)',
  delInk: '#ffb86a',
  pr: '#c4b4ff',
} as const;

export const isLive = (phase: Phase) => phase === 'running' || phase === 'writing';

/** What a step row shows right now. */
export const stepView = (i: number, t: number, live: boolean) => {
  const done = t >= (ends[i] ?? 0);
  const running = !done && t >= (starts[i] ?? 0) && live;
  return { done, running, stopped: !done && !running };
};

/**
 * The steps that have started: the agent's script up to where it is now. Before
 * the approval it stops at the draft; once approved it runs on to the end.
 */
export const visibleSteps = (approved: boolean, live: boolean, t: number) => {
  const lastStep = approved ? STEPS.length : DRAFT + 1;
  return STEPS.map((s, i) => ({ s, i })).filter(
    ({ i }) => i < lastStep && (t >= (starts[i] ?? 0) || (!live && t >= (ends[i] ?? 0))),
  );
};

/** `n.n s` for a duration in tenths of a second. */
export const secs = (tenths: number) => `${(tenths / 10).toFixed(1)}s`;

/** What the status region says when the run needs the reader. */
export const runAnnouncement = (phase: Phase) => {
  if (phase === 'waiting') {
    return 'Waiting for your approval to write 2 files.';
  }
  if (phase === 'done') {
    return 'Done. 2 files changed, 18 of 18 checks passed.';
  }
  return phase === 'stopped' || phase === 'rejected' ? 'Stopped.' : '';
};

/** The line of a run that ended without finishing: whether it wrote anything. */
export const stoppedLine = (phase: Phase, approved: boolean) => {
  if (phase === 'rejected') {
    return 'Change rejected. Nothing was written.';
  }
  return approved ? 'Stopped. The files are already saved.' : 'Stopped. Nothing was written.';
};
