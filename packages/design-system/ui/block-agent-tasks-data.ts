export type TaskState = 'running' | 'ready' | 'pr' | 'merged' | 'canceled';
/** What a task is doing to its pull request: nothing, opening it or merging it. */
type TaskOp = '' | 'opening' | 'merging';

export type Task = {
  readonly id: number;
  readonly title: string;
  readonly repo: string;
  readonly branch: string;
  readonly model: string;
  /** Seconds the agent has been at it. */
  readonly age: number;
  readonly state: TaskState;
  readonly op: TaskOp;
  /** Beats left before the pull request opens or merges. */
  readonly left: number;
  readonly pr: number;
  readonly adds: number;
  readonly dels: number;
  readonly files: number;
  readonly checks: number;
};

export const REPOS = ['fernhill/booking-web', 'fernhill/clinic-api', 'fernhill/reminders'] as const;
export const BRANCHES = ['main', 'release-4.2', 'staging'] as const;
export const MODELS = ['Larch 2', 'Larch 2 mini', 'Larch 3 preview'] as const;

/** A stage runs from this age; the task is ready at READY_AT. */
export const STAGES: ReadonlyArray<{
  readonly from: number;
  readonly label: string;
  readonly step: string;
}> = [
  { from: 0, label: 'Waiting in the queue', step: 'Waiting in the queue' },
  { from: 2, label: 'Reading the code', step: 'Reading the code' },
  { from: 4, label: 'Planning the change', step: 'Planning the change' },
  { from: 6, label: 'Editing files', step: 'Editing files' },
  { from: 8, label: 'Running the tests', step: 'Running the tests' },
];
export const READY_AT = 12;
/** Beats a pull request takes to open or to merge. */
export const OP_BEATS = 3;

export const stageOf = (age: number) => {
  let stage = 0;
  for (const [i, s] of STAGES.entries()) {
    if (age >= s.from) {
      stage = i;
    }
  }
  return stage;
};

const hash = (text: string) => {
  let acc = 7;
  for (const ch of text) {
    acc = (acc * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  }
  return acc;
};

type Extra = Partial<Pick<Task, 'adds' | 'dels' | 'files' | 'checks' | 'pr'>>;

/** A task with figures worked out from its title, so a new task reads the same every time. */
export const makeTask = (
  id: number,
  title: string,
  repo: string,
  branch: string,
  model: string,
  age: number,
  state: TaskState,
  extra: Extra = {},
): Task => {
  const n = hash(title);
  return {
    id,
    title,
    repo,
    branch,
    model,
    age,
    state,
    op: '',
    left: 0,
    pr: 0,
    adds: 60 + (n % 100),
    dels: 4 + (n % 17),
    files: 3 + (n % 5),
    checks: 18 + (n % 8),
    ...extra,
  };
};

export const INITIAL: ReadonlyArray<Task> = [
  makeTask(
    1,
    'Send a text reminder 24 hours before each visit',
    'fernhill/reminders',
    'main',
    'Larch 2',
    8,
    'running',
    {
      adds: 96,
      dels: 12,
      files: 4,
      checks: 22,
    },
  ),
  makeTask(
    2,
    'Let practitioners block out lunch on the rota',
    'fernhill/booking-web',
    'main',
    'Larch 2 mini',
    12,
    'ready',
    {
      adds: 142,
      dels: 18,
      files: 6,
      checks: 24,
    },
  ),
  makeTask(
    3,
    'Fix the double booking when two rooms share a slot',
    'fernhill/clinic-api',
    'release-4.2',
    'Larch 2',
    12,
    'merged',
    {
      pr: 597,
    },
  ),
];

export const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'running', label: 'Running' },
  { value: 'ready', label: 'Ready for review' },
  { value: 'merged', label: 'Merged' },
] as const;

export const inFilter = (t: Task, f: string) => {
  if (f === 'all') {
    return true;
  }
  return f === 'ready' ? t.state === 'ready' || t.state === 'pr' : t.state === f;
};

export const countsOf = (tasks: ReadonlyArray<Task>) => ({
  all: tasks.length,
  running: tasks.filter((t) => t.state === 'running').length,
  ready: tasks.filter((t) => t.state === 'ready' || t.state === 'pr').length,
  merged: tasks.filter((t) => t.state === 'merged').length,
});

/** Something to wait for: a task that runs, or a pull request that opens or merges. */
export const isBusy = (tasks: ReadonlyArray<Task>) =>
  tasks.some((t) => t.state === 'running' || t.op !== '');

/** The three steps of a task, as `done`, `current` or `todo`. */
export const stepStatus = (t: Task, i: number) => {
  const stage = stageOf(t.age);
  const running = t.state === 'running';
  return {
    done: !running || stage > i + 1,
    current: running && stage === i + 1,
    todo: running && stage < i + 1,
  };
};

export const capitalised = (title: string) => title.charAt(0).toUpperCase() + title.slice(1);

/** The line under the list, for a screen reader. */
export const tasksAnnouncement = (tasks: ReadonlyArray<Task>, note: string) => {
  const c = countsOf(tasks);
  return `${c.running} running, ${c.ready} ready for review, ${c.merged} merged. ${note}`;
};
