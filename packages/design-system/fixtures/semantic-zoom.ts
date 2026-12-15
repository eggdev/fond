import type {
  WorkPerson,
  WorkStatus,
  WorkTeam,
} from '@repo/design-system/ui/block-semantic-zoom-options';

/** Sample work across Fernhill's five teams for BlockSemanticZoom: teams, projects, tasks. */
type RawTask = readonly [name: string, status: WorkStatus, due: string | null, who: string];

const PEOPLE: Readonly<globalThis.Record<string, string>> = {
  IM: 'Iris Moon',
  CD: 'Cara Doyle',
  DP: 'Dev Patel',
  JA: 'Jon Abara',
  BO: 'Ben Ochoa',
  FW: 'Finn Walsh',
  AK: 'Ada Kerr',
  HL: 'Hugo Lind',
  GR: 'Gita Rao',
  KS: 'Kit Sato',
  LF: 'Lena Ford',
};

const TEAM_NAMES = ['Booking', 'Clinic success', 'Platform', 'Growth', 'Payments'] as const;

const RAW_TEAMS: ReadonlyArray<
  ReadonlyArray<readonly [name: string, tasks: ReadonlyArray<RawTask>]>
> = [
  [
    [
      'Waitlist offers',
      [
        ['Test reminders', 'open', '20 Nov', 'IM'],
        ['Write up the copy', 'done', null, 'CD'],
        ['Fix edge cases', 'open', '15 Dec', 'IM'],
        ['Ship the rollout', 'open', '15 Nov', 'CD'],
        ['Test access rules', 'blocked', '6 Dec', 'IM'],
        ['Ship the rollout', 'open', '29 Nov', 'CD'],
      ],
    ],
    [
      'Group sessions',
      [
        ['Plan edge cases', 'done', null, 'CD'],
        ['Ship the empty state', 'done', null, 'DP'],
        ['Ship the API', 'open', '16 Nov', 'JA'],
        ['Draft edge cases', 'done', null, 'CD'],
      ],
    ],
    [
      'Online forms',
      [
        ['Draft analytics', 'done', null, 'BO'],
        ['Measure analytics', 'done', null, 'FW'],
        ['Review edge cases', 'open', '15 Nov', 'BO'],
        ['Plan the rollout', 'open', '15 Nov', 'FW'],
      ],
    ],
    [
      'Reschedule by text',
      [
        ['Write up the empty state', 'open', '4 Dec', 'BO'],
        ['Draft analytics', 'blocked', '17 Dec', 'FW'],
        ['Measure the rollout', 'done', null, 'AK'],
        ['Test edge cases', 'blocked', '21 Dec', 'BO'],
        ['Draft analytics', 'done', null, 'FW'],
      ],
    ],
  ],
  [
    [
      'New clinic setup',
      [
        ['Test the empty state', 'done', null, 'JA'],
        ['Review the API', 'done', null, 'CD'],
        ['Review the empty state', 'done', null, 'BO'],
        ['Measure edge cases', 'done', null, 'JA'],
        ['Test the rollout', 'done', null, 'CD'],
        ['Ship the empty state', 'open', '19 Nov', 'BO'],
      ],
    ],
    [
      'Training videos',
      [
        ['Ship the empty state', 'open', '12 Dec', 'HL'],
        ['Review the copy', 'done', null, 'BO'],
        ['Measure reminders', 'blocked', '27 Nov', 'HL'],
        ['Plan edge cases', 'done', null, 'BO'],
        ['Draft access rules', 'done', null, 'HL'],
      ],
    ],
    [
      'Health checks',
      [
        ['Write up the API', 'done', null, 'BO'],
        ['Plan analytics', 'done', null, 'FW'],
        ['Measure analytics', 'done', null, 'AK'],
        ['Ship access rules', 'open', '17 Dec', 'CD'],
      ],
    ],
  ],
  [
    [
      'Faster calendar',
      [
        ['Plan access rules', 'done', null, 'DP'],
        ['Write up the empty state', 'open', '10 Dec', 'BO'],
        ['Fix the empty state', 'done', null, 'AK'],
        ['Test the API', 'blocked', '21 Nov', 'FW'],
        ['Test the copy', 'done', null, 'DP'],
        ['Plan reminders', 'blocked', '23 Nov', 'BO'],
      ],
    ],
    [
      'Room sync',
      [
        ['Review the API', 'open', '29 Nov', 'DP'],
        ['Review the empty state', 'done', null, 'DP'],
        ['Review edge cases', 'open', '24 Nov', 'DP'],
        ['Plan access rules', 'open', '16 Nov', 'DP'],
        ['Measure reminders', 'open', '17 Dec', 'DP'],
        ['Plan reminders', 'open', '25 Nov', 'DP'],
      ],
    ],
    [
      'Audit log',
      [
        ['Ship the copy', 'blocked', '3 Dec', 'GR'],
        ['Fix analytics', 'blocked', '17 Nov', 'JA'],
        ['Fix reminders', 'done', null, 'DP'],
        ['Plan the copy', 'open', '1 Dec', 'GR'],
        ['Write up reminders', 'done', null, 'JA'],
      ],
    ],
    [
      'Data export',
      [
        ['Test edge cases', 'open', '16 Dec', 'CD'],
        ['Ship the API', 'open', '17 Dec', 'DP'],
        ['Draft the empty state', 'done', null, 'CD'],
        ['Measure reminders', 'blocked', '22 Nov', 'DP'],
      ],
    ],
  ],
  [
    [
      'Referral rewards',
      [
        ['Plan the API', 'done', null, 'KS'],
        ['Write up the rollout', 'done', null, 'DP'],
        ['Draft the API', 'done', null, 'KS'],
        ['Fix access rules', 'open', '1 Dec', 'DP'],
      ],
    ],
    [
      'Pricing page',
      [
        ['Review the copy', 'done', null, 'KS'],
        ['Fix analytics', 'done', null, 'FW'],
        ['Plan the copy', 'done', null, 'KS'],
        ['Plan the API', 'done', null, 'FW'],
        ['Measure the rollout', 'blocked', '7 Dec', 'KS'],
        ['Measure the rollout', 'done', null, 'FW'],
      ],
    ],
    [
      'Trial emails',
      [
        ['Draft the rollout', 'open', '19 Dec', 'HL'],
        ['Ship the API', 'blocked', '28 Nov', 'LF'],
        ['Draft the copy', 'blocked', '11 Dec', 'HL'],
        ['Measure the empty state', 'blocked', '30 Nov', 'LF'],
        ['Plan reminders', 'blocked', '13 Dec', 'HL'],
        ['Ship access rules', 'open', '4 Dec', 'LF'],
      ],
    ],
  ],
  [
    [
      'Card on file',
      [
        ['Measure the empty state', 'open', '28 Nov', 'CD'],
        ['Write up the copy', 'done', null, 'AK'],
        ['Measure reminders', 'open', '8 Dec', 'CD'],
        ['Measure edge cases', 'done', null, 'AK'],
      ],
    ],
    [
      'Deposits',
      [
        ['Plan the empty state', 'open', '14 Nov', 'HL'],
        ['Review the copy', 'done', null, 'FW'],
        ['Measure edge cases', 'open', '7 Dec', 'IM'],
        ['Write up the API', 'open', '2 Dec', 'HL'],
      ],
    ],
    [
      'Refund flow',
      [
        ['Write up the copy', 'done', null, 'FW'],
        ['Ship the API', 'blocked', '21 Dec', 'AK'],
        ['Write up the empty state', 'open', '16 Dec', 'DP'],
        ['Ship reminders', 'open', '21 Dec', 'FW'],
      ],
    ],
  ],
];

/** `20 Nov` as an ISO date in 2026. */
const isoOf = (due: string) => {
  const [day = '1', month = 'Nov'] = due.split(' ');
  return `2026-${month === 'Dec' ? '12' : '11'}-${day.padStart(2, '0')}`;
};

export const workPeople: ReadonlyArray<WorkPerson> = Object.entries(PEOPLE).map(
  ([initials, name]) => ({ id: initials, name, initials }),
);

export const workTeams: ReadonlyArray<WorkTeam> = RAW_TEAMS.map((team, ti) => ({
  id: `team-${ti}`,
  name: TEAM_NAMES[ti] ?? `Team ${ti + 1}`,
  projects: team.map(([name, tasks], pi) => ({
    id: `team-${ti}-p${pi}`,
    name,
    tasks: tasks.map(([task, status, due, who], k) => ({
      id: `team-${ti}-p${pi}-t${k}`,
      name: task,
      status,
      due: due === null ? null : isoOf(due),
      owner: who,
    })),
  })),
}));
