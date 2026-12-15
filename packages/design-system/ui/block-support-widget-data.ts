import type { Hue } from '@repo/design-system/ui/block-colors';

export const AGENT = {
  name: 'Priya Nair',
  first: 'Priya',
  initials: 'PN',
  hue: 'amber' satisfies Hue,
} as const;

export const NAV = ['Today', 'Bookings', 'Patients', 'Exports', 'Settings'] as const;

export type ExportState = 'Ready' | 'Running' | 'Failed' | 'Paused';

export type ScheduledExport = {
  readonly name: string;
  readonly when: string;
  readonly state: ExportState;
};

export const EXPORTS: ReadonlyArray<ScheduledExport> = [
  {
    name: 'Daily bookings to accounting',
    when: 'Every day at 18:00. Last run Yesterday 18:00',
    state: 'Ready',
  },
  {
    name: 'Weekly no-show report',
    when: 'Mondays at 07:00. Last run today 07:00',
    state: 'Running',
  },
  {
    name: 'Patient list for the insurer',
    when: 'First of the month. Last run Nov 1, 06:00',
    state: 'Failed',
  },
  {
    name: 'Practitioner hours for payroll',
    when: 'Every other Friday. Last run Oct 24, 17:00',
    state: 'Paused',
  },
];

export const STATE_BADGE: Readonly<
  globalThis.Record<
    ExportState,
    { readonly variant: 'success-light' | 'info' | 'error' | 'outline' }
  >
> = {
  Ready: { variant: 'success-light' },
  Running: { variant: 'info' },
  Failed: { variant: 'error' },
  Paused: { variant: 'outline' },
};

type ArticleSection = {
  readonly id: string;
  readonly title: string;
  readonly body: ReadonlyArray<string>;
};

export type ExportArticle = {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
  readonly topic: string;
  readonly minutes: number;
  readonly sections: ReadonlyArray<ArticleSection>;
};

const section = (title: string, ...body: ReadonlyArray<string>): ArticleSection => ({
  id: title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-|-$/gu, ''),
  title,
  body,
});

export const EXPORT_ARTICLES: ReadonlyArray<ExportArticle> = [
  {
    id: 'export-failed',
    title: 'Why did my export fail?',
    blurb: 'The three usual causes and how to fix each one.',
    topic: 'exports',
    minutes: 2,
    sections: [
      section(
        'The usual causes',
        'Most failed exports are an expired connection, a destination that is full, or a column that was removed from the receiving file.',
        'Open the export and choose Run now. The message under the failed run names the cause.',
      ),
    ],
  },
  {
    id: 'export-schedule',
    title: 'Schedule an export to your accounting tool',
    blurb: 'Send bookings and payments on a fixed day and time.',
    topic: 'exports',
    minutes: 2,
    sections: [
      section(
        'Pick a day and time',
        'Choose Exports, then New export. Pick the data, the destination and when it runs. The first run happens at the next scheduled time.',
      ),
    ],
  },
  {
    id: 'export-columns',
    title: 'Choose the columns an export includes',
    blurb: 'Leave out what the receiver does not need.',
    topic: 'exports',
    minutes: 2,
    sections: [
      section(
        'Columns',
        'Open the export and choose Columns. Untick the ones the receiver does not need. Names and contact details are off by default.',
      ),
    ],
  },
  {
    id: 'export-pause',
    title: 'Pause or resume a scheduled export',
    blurb: 'Stop it for a holiday without losing the setup.',
    topic: 'exports',
    minutes: 1,
    sections: [
      section(
        'Pause',
        'Open the export and choose Pause. Nothing runs until you resume it, and every setting stays as it was.',
        'When you resume, Fernhill does not catch up on the runs it missed. Run it once by hand if you need them.',
      ),
    ],
  },
  {
    id: 'export-privacy',
    title: 'Who can see exported patient data',
    blurb: 'Roles, audit log and where the files go.',
    topic: 'exports',
    minutes: 3,
    sections: [
      section(
        'Access',
        'Only owners and billing leads can create an export that includes patient details. Every run is recorded in the audit log.',
      ),
    ],
  },
];

export const CHAT_START = [
  {
    id: 'c1',
    from: 'agent',
    text: 'Hi Lena, I saw the insurer export failed this morning. Want me to look at it with you?',
  },
] as const;

export const CHAT_REPLIES: ReadonlyArray<string> = [
  'Thanks. The insurer connection expired on Friday. I have sent you a link to sign in again, then the export runs on its own.',
  'Got it. I will keep an eye on the next run and write here if it fails again.',
];

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Articles whose title or blurb contain every word typed; title matches first. */
export function searchArticles(
  list: ReadonlyArray<ExportArticle>,
  query: string,
): ReadonlyArray<ExportArticle> {
  const words = query
    .toLowerCase()
    .split(/\s+/u)
    .filter((w) => w !== '');
  if (words.length === 0) {
    return [];
  }
  const hits = list.filter((a) => {
    const text = `${a.title} ${a.blurb}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const inTitle = (a: ExportArticle) => words.every((w) => a.title.toLowerCase().includes(w));
  return hits.toSorted(
    (a, b) => Number(inTitle(b)) - Number(inTitle(a)) || list.indexOf(a) - list.indexOf(b),
  );
}
