import type { Hue } from '@repo/design-system/ui/block-colors';

export type GoalStatus = 'on-track' | 'at-risk' | 'off-track';
export type GoalTone = 'green' | 'amber' | 'orange';

export const GOAL_STATUS: Readonly<
  globalThis.Record<GoalStatus, { readonly label: string; readonly tone: GoalTone }>
> = {
  'on-track': { label: 'On track', tone: 'green' },
  'at-risk': { label: 'At risk', tone: 'amber' },
  'off-track': { label: 'Off track', tone: 'orange' },
};

export const GOAL_STATUSES: ReadonlyArray<GoalStatus> = ['on-track', 'at-risk', 'off-track'];

export const GOAL_TONE_HUE: Readonly<globalThis.Record<GoalTone, Hue>> = {
  green: 'emerald',
  amber: 'amber',
  orange: 'orange',
};

export type GoalKeyResult = {
  readonly id: string;
  readonly label: string;
  readonly start: number;
  readonly target: number;
  readonly value: number;
  /** Appended to a value: "%" or " clinics". */
  readonly unit: string;
};

export type GoalObjective = {
  readonly id: string;
  readonly title: string;
  readonly owner: string;
  readonly initials: string;
  readonly hue: Hue;
  readonly status: GoalStatus;
  readonly krs: ReadonlyArray<GoalKeyResult>;
};

export type GoalQuarter = {
  readonly id: 'q3' | 'q4' | 'q1';
  readonly label: string;
  readonly sub: string;
  readonly note: string | null;
  readonly state: 'closed' | 'current' | 'planning';
  readonly objectives: ReadonlyArray<GoalObjective>;
};

export const GOAL_QUARTERS: ReadonlyArray<GoalQuarter> = [
  {
    id: 'q3',
    label: 'Q3 2026',
    sub: 'Closed Sep 30',
    note: 'Final scores. This quarter is closed.',
    state: 'closed',
    objectives: [
      {
        id: 'q3-booking',
        title: 'Make online booking the default',
        owner: 'Iris Vega',
        initials: 'IV',
        hue: 'sky',
        status: 'at-risk',
        krs: [
          {
            id: 'q3-k1',
            label: 'Visits booked online',
            start: 0,
            target: 100,
            value: 90,
            unit: '%',
          },
          {
            id: 'q3-k2',
            label: 'Clinics with a live booking page',
            start: 0,
            target: 25,
            value: 21.5,
            unit: ' clinics',
          },
        ],
      },
      {
        id: 'q3-noshow',
        title: 'Cut no-shows across the network',
        owner: 'Noor Haddad',
        initials: 'NH',
        hue: 'orange',
        status: 'at-risk',
        krs: [
          {
            id: 'q3-k3',
            label: 'Visits missed without notice',
            start: 9,
            target: 5,
            value: 6.6,
            unit: '%',
          },
          {
            id: 'q3-k4',
            label: 'Reminders confirmed by patients',
            start: 40,
            target: 70,
            value: 55,
            unit: '%',
          },
        ],
      },
    ],
  },
  {
    id: 'q4',
    label: 'Q4 2026',
    sub: 'Week 7 of 13',
    note: null,
    state: 'current',
    objectives: [
      {
        id: 'afternoon',
        title: 'Fill every room in the afternoon',
        owner: 'Tomas Reyes',
        initials: 'TR',
        hue: 'green',
        status: 'at-risk',
        krs: [
          {
            id: 'k-rooms',
            label: 'Afternoon room use',
            start: 54,
            target: 80,
            value: 66,
            unit: '%',
          },
          {
            id: 'k-waitlist',
            label: 'Clinics using the waitlist',
            start: 4,
            target: 25,
            value: 11,
            unit: ' clinics',
          },
        ],
      },
      {
        id: 'noshows',
        title: 'Bring no-shows under five percent',
        owner: 'Noor Haddad',
        initials: 'NH',
        hue: 'orange',
        status: 'off-track',
        krs: [
          {
            id: 'k-missed',
            label: 'Visits missed without notice',
            start: 6.8,
            target: 4.9,
            value: 6.1,
            unit: '%',
          },
          {
            id: 'k-confirmed',
            label: 'Reminders confirmed by patients',
            start: 41,
            target: 70,
            value: 58,
            unit: '%',
          },
        ],
      },
      {
        id: 'northgate',
        title: 'Onboard the Northgate group',
        owner: 'Kofi Mensah',
        initials: 'KM',
        hue: 'violet',
        status: 'on-track',
        krs: [
          {
            id: 'k-practitioners',
            label: 'Practitioners onboarded',
            start: 0,
            target: 12,
            value: 9,
            unit: '',
          },
          {
            id: 'k-desk',
            label: 'Front desk staff trained',
            start: 0,
            target: 6,
            value: 4,
            unit: '',
          },
        ],
      },
    ],
  },
  {
    id: 'q1',
    label: 'Q1 2027',
    sub: 'Planning, starts Jan 4',
    note: 'Draft goals. Check-ins open on Jan 4.',
    state: 'planning',
    objectives: [
      {
        id: 'q1-evening',
        title: 'Launch evening hours in ten clinics',
        owner: 'Lena Brandt',
        initials: 'LB',
        hue: 'pink',
        status: 'on-track',
        krs: [
          {
            id: 'q1-k1',
            label: 'Clinics open until 8pm',
            start: 0,
            target: 10,
            value: 0,
            unit: ' clinics',
          },
          { id: 'q1-k2', label: 'Evening slots booked', start: 0, target: 60, value: 0, unit: '%' },
        ],
      },
      {
        id: 'q1-phone',
        title: 'Halve the time a patient waits on the phone',
        owner: 'Ana Pires',
        initials: 'AP',
        hue: 'green',
        status: 'on-track',
        krs: [
          { id: 'q1-k3', label: 'Average wait', start: 6, target: 3, value: 6, unit: ' min' },
          {
            id: 'q1-k4',
            label: 'Calls answered in 30 seconds',
            start: 50,
            target: 90,
            value: 50,
            unit: '%',
          },
        ],
      },
    ],
  },
];

export const ALL_GOAL_KRS = GOAL_QUARTERS.flatMap((q) => q.objectives.flatMap((o) => o.krs));
export const ALL_GOAL_OBJECTIVES = GOAL_QUARTERS.flatMap((q) => q.objectives);

const BAR_HUE: Readonly<globalThis.Record<string, Hue>> = {
  afternoon: 'violet',
  'k-rooms': 'violet',
  'k-waitlist': 'violet',
  noshows: 'pink',
  'k-missed': 'pink',
  'k-confirmed': 'green',
  northgate: 'green',
  'k-practitioners': 'green',
  'k-desk': 'green',
};

export const goalBarHue = (id: string, fallback: Hue): Hue => BAR_HUE[id] ?? fallback;

export const goalKrPct = (kr: GoalKeyResult, value: number) => {
  const span = kr.target - kr.start;
  if (span === 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, ((value - kr.start) / span) * 100));
};

export const goalMean = (xs: ReadonlyArray<number>) =>
  xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;

export const fmtGoalValue = (n: number) => String(Math.round(n * 100) / 100);

export const parseGoalDraft = (draft: string): number | null => {
  const trimmed = draft.trim();
  if (trimmed === '') {
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};
