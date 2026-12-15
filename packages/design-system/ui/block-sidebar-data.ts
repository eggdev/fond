import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import {
  BookOpen,
  Calendar,
  ChartLine,
  Clock,
  FileStack,
  FileText,
  Flag,
  Folder,
  House,
  Inbox,
  Mail as MailIcon,
  Settings,
  Star,
  Users,
} from 'lucide';

export type SidebarLayout = 'rail' | 'workspace' | 'inbox' | 'docs';
export type SidebarHue = 'blue' | 'green' | 'orange' | 'violet' | 'pink';
export type VisitTone = 'green' | 'amber' | 'orange';

export const LAYOUTS: ReadonlyArray<{
  readonly id: SidebarLayout;
  readonly label: string;
  readonly blurb: string;
}> = [
  {
    id: 'rail',
    label: 'App rail',
    blurb: 'The main places of the app, folding to an icon rail. Press [ to fold.',
  },
  {
    id: 'workspace',
    label: 'Workspace',
    blurb: "One clinic's areas under a clinic switcher. Press [ to fold.",
  },
  {
    id: 'inbox',
    label: 'Inbox',
    blurb: 'Message folders with unread counts beside a mail page. Press [ to fold.',
  },
  {
    id: 'docs',
    label: 'Docs',
    blurb: 'A tree of help articles beside the open article. Press [ to fold.',
  },
];

export type SidebarLink = {
  readonly kind: 'link';
  readonly id: string;
  readonly label: string;
  readonly icon?: ReadonlyArray<IconShape>;
  readonly badge?: string;
};

export type SidebarGroupItem = {
  readonly kind: 'group';
  readonly id: string;
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
  readonly children: ReadonlyArray<SidebarLink>;
};

type SidebarNavItem = SidebarLink | SidebarGroupItem;

export type SidebarSection = {
  readonly label?: string;
  readonly items: ReadonlyArray<SidebarNavItem>;
};

const link = (
  id: string,
  label: string,
  icon?: ReadonlyArray<IconShape>,
  badge?: string,
): SidebarLink => ({
  kind: 'link',
  id,
  label,
  ...(icon === undefined ? {} : { icon }),
  ...(badge === undefined ? {} : { badge }),
});

export const NAV: Readonly<globalThis.Record<SidebarLayout, ReadonlyArray<SidebarSection>>> = {
  rail: [
    {
      items: [
        link('today', 'Today', House),
        link('calendar', 'Calendar', Calendar),
        link('patients', 'Patients', Users),
        {
          kind: 'group',
          id: 'clinics',
          label: 'Clinics',
          icon: Folder,
          children: [
            link('harbour', 'Harbour Street'),
            link('mill', 'Mill Lane'),
            link('northgate', 'Northgate'),
          ],
        },
        link('reports', 'Reports', ChartLine),
      ],
    },
    { label: 'Account', items: [link('settings', 'Settings', Settings)] },
  ],
  workspace: [
    {
      items: [
        link('overview', 'Overview', House),
        link('rota', 'Rota', Clock),
        {
          kind: 'group',
          id: 'rooms',
          label: 'Rooms',
          icon: FileStack,
          children: [
            link('room-1', 'Room 1'),
            link('room-2', 'Room 2'),
            link('surgery', 'Minor surgery'),
          ],
        },
        link('team', 'Team', Users),
      ],
    },
    {
      label: 'Favourites',
      items: [link('no-shows', 'No-show follow-ups', Star), link('audit', 'Infection audit', Flag)],
    },
  ],
  inbox: [
    {
      items: [
        link('inbox', 'Inbox', Inbox, '4'),
        link('waiting', 'Waiting on patient', Clock, '2'),
        link('flagged', 'Flagged', Flag),
        link('sent', 'Sent', MailIcon),
      ],
    },
    { label: 'Shared', items: [link('front-desk', 'Front desk', Users, '9')] },
  ],
  docs: [
    {
      items: [
        {
          kind: 'group',
          id: 'getting-started',
          label: 'Getting started',
          icon: BookOpen,
          children: [link('set-up', 'Set up your clinic'), link('invite', 'Invite practitioners')],
        },
        {
          kind: 'group',
          id: 'bookings',
          label: 'Bookings',
          icon: Calendar,
          children: [
            link('booking-page', 'Your booking page'),
            link('reminders', 'Reminder texts'),
            link('deposits', 'No-shows and deposits'),
          ],
        },
        link('billing', 'Billing', FileText),
      ],
    },
  ],
};

export const BRAND: Readonly<globalThis.Record<SidebarLayout, string>> = {
  rail: 'Fernhill',
  workspace: '',
  inbox: 'Fernhill mail',
  docs: 'Fernhill help',
};

export const CLINICS: ReadonlyArray<{
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly initial: string;
  readonly hue: SidebarHue;
}> = [
  {
    id: 'harbour',
    name: 'Harbour Street',
    detail: '5 rooms, 14 people',
    initial: 'H',
    hue: 'blue',
  },
  { id: 'mill', name: 'Mill Lane', detail: '3 rooms, 8 people', initial: 'M', hue: 'orange' },
  { id: 'northgate', name: 'Northgate', detail: '4 rooms, 11 people', initial: 'N', hue: 'violet' },
];

export const ONLINE: ReadonlyArray<{
  readonly initials: string;
  readonly name: string;
  readonly hue: SidebarHue;
}> = [
  { initials: 'LB', name: 'Dr Lena Brandt', hue: 'blue' },
  { initials: 'ON', name: 'Ola Nwosu', hue: 'orange' },
  { initials: 'MR', name: 'Mateo Ruiz', hue: 'pink' },
];

export const SIDEBAR_HUE_RING: Readonly<globalThis.Record<SidebarHue, string>> = {
  blue: BlockColors.hueColors.sky.fill,
  green: BlockColors.hueColors.emerald.fill,
  orange: BlockColors.hueColors.orange.fill,
  violet: BlockColors.hueColors.violet.fill,
  pink: BlockColors.hueColors.pink.fill,
};

export const TONE_STYLE: Readonly<
  globalThis.Record<VisitTone, { readonly bg: string; readonly fg: string }>
> = {
  green: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.emerald.fill, 0.15),
    fg: BlockColors.hueColors.emerald.ink,
  },
  amber: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.amber.fill, 0.15),
    fg: BlockColors.hueColors.amber.ink,
  },
  orange: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.15),
    fg: BlockColors.hueColors.orange.ink,
  },
};

export type Visit = {
  readonly time: string;
  readonly who: string;
  readonly what: string;
  readonly status: 'Checked in' | 'Booked' | 'Running late';
};

export type StatsPageData = {
  readonly stats: readonly [number, number, number];
  readonly visits: ReadonlyArray<Visit>;
};

const v = (time: string, who: string, what: string, status: Visit['status']): Visit => ({
  time,
  who,
  what,
  status,
});

const SPECIAL: Readonly<globalThis.Record<string, StatsPageData>> = {
  harbour: {
    stats: [29, 4, 5],
    visits: [
      v('09:30', 'Kwame Mensah', 'Hearing test', 'Checked in'),
      v('10:00', 'Diego Alvarez', 'Dental check', 'Checked in'),
      v('11:30', 'Kwame Mensah', 'Skin check', 'Booked'),
      v('12:00', 'Isla Mackenzie', 'Vaccination', 'Checked in'),
      v('13:30', 'Freya Lindqvist', 'Physiotherapy', 'Checked in'),
    ],
  },
  reports: {
    stats: [47, 4, 3],
    visits: [
      v('09:30', 'Isla Mackenzie', 'Vaccination', 'Checked in'),
      v('10:00', 'Amara Okafor', 'Hearing test', 'Booked'),
      v('11:00', 'Hana Sato', 'Vaccination', 'Running late'),
      v('12:30', 'Diego Alvarez', 'Hearing test', 'Booked'),
      v('13:00', 'Hana Sato', 'Vaccination', 'Checked in'),
    ],
  },
  overview: {
    stats: [25, 4, 4],
    visits: [
      v('09:30', 'Hana Sato', 'Knee review', 'Checked in'),
      v('10:00', 'Freya Lindqvist', 'Hearing test', 'Booked'),
      v('11:30', 'Kwame Mensah', 'Knee review', 'Running late'),
      v('12:00', 'Diego Alvarez', 'Knee review', 'Checked in'),
      v('13:00', 'Freya Lindqvist', 'Hearing test', 'Booked'),
    ],
  },
  mill: {
    stats: [34, 2, 3],
    visits: [
      v('09:00', 'Yusuf Demir', 'Eye test', 'Checked in'),
      v('10:30', 'Tomasz Wiśniewski', 'Hearing test', 'Booked'),
      v('11:00', 'Isla Mackenzie', 'Skin check', 'Checked in'),
      v('12:30', 'Amara Okafor', 'Physiotherapy', 'Booked'),
      v('14:00', 'Hana Sato', 'Vaccination', 'Running late'),
    ],
  },
};

const NAMES = [
  'Kwame Mensah',
  'Diego Alvarez',
  'Isla Mackenzie',
  'Freya Lindqvist',
  'Hana Sato',
  'Amara Okafor',
  'Tomasz Wiśniewski',
  'Yusuf Demir',
];
const WHAT = [
  'Hearing test',
  'Dental check',
  'Skin check',
  'Vaccination',
  'Physiotherapy',
  'Knee review',
];
const STAT: ReadonlyArray<Visit['status']> = [
  'Checked in',
  'Booked',
  'Checked in',
  'Running late',
  'Booked',
];
const TIMES = ['09:30', '10:00', '11:30', '12:00', '13:30'];

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7);

export const pageFor = (id: string): StatsPageData => {
  const known = SPECIAL[id];
  if (known) {
    return known;
  }
  const n = hash(id);
  return {
    stats: [18 + (n % 30), 2 + (n % 4), 1 + (n % 5)],
    visits: TIMES.map((time, i) =>
      v(
        time,
        NAMES[(n + i * 3) % NAMES.length] ?? NAMES[0] ?? '',
        WHAT[(n + i) % WHAT.length] ?? WHAT[0] ?? '',
        STAT[(n + i) % STAT.length] ?? 'Booked',
      ),
    ),
  };
};

export const labelOf = (sections: ReadonlyArray<SidebarSection>, id: string): string => {
  for (const s of sections) {
    for (const i of s.items) {
      if (i.kind === 'link' && i.id === id) {
        return i.label;
      }
      if (i.kind === 'group') {
        for (const c of i.children) {
          if (c.id === id) {
            return c.label;
          }
        }
      }
    }
  }
  return id;
};

export const parentOf = (
  sections: ReadonlyArray<SidebarSection>,
  id: string,
): SidebarGroupItem | undefined => {
  for (const s of sections) {
    for (const i of s.items) {
      if (i.kind === 'group' && i.children.some((c) => c.id === id)) {
        return i;
      }
    }
  }
  return undefined;
};

export const STATUS_TONE: Readonly<globalThis.Record<Visit['status'], VisitTone>> = {
  'Checked in': 'green',
  Booked: 'amber',
  'Running late': 'orange',
};
