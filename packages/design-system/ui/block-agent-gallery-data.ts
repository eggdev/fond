import { app } from '@repo/design-system/fixtures/agent-apps';

export type Agent = {
  readonly id: number;
  readonly name: string;
  readonly team: string;
  readonly model: string;
  readonly desc: string;
  readonly apps: ReadonlyArray<string>;
  readonly rating: number;
  readonly installs: number;
  /** The three steps of its sample run. */
  readonly run: ReadonlyArray<string>;
};

export const TEAMS = ['Front desk', 'Practitioners', 'Billing', 'Managers'] as const;

const AGENTS: ReadonlyArray<Agent> = [
  {
    id: 1,
    name: 'No-show follow-up',
    team: 'Front desk',
    model: 'Larch 2 mini',
    rating: 4.8,
    installs: 2100,
    apps: ['diary', 'inbox'],
    desc: 'Texts patients who missed a visit and offers the next free slot.',
    run: [
      'Found 6 missed visits at Harbour Street today',
      'Matched each patient to a free slot this week',
      'Sent 6 texts, 4 patients rebooked',
    ],
  },
  {
    id: 2,
    name: 'Waitlist filler',
    team: 'Front desk',
    model: 'Larch 2',
    rating: 4.7,
    installs: 1700,
    apps: ['diary', 'records', 'inbox'],
    desc: 'Offers a cancelled slot to the first patient on the waitlist.',
    run: [
      'Found a free slot at 10:30 on Thursday',
      'Checked the waitlist, 3 patients are first in line',
      'Offered the slot to the first patient, who accepted',
    ],
  },
  {
    id: 3,
    name: 'Visit note tidier',
    team: 'Practitioners',
    model: 'Larch 3 preview',
    rating: 4.6,
    installs: 932,
    apps: ['records', 'diary'],
    desc: "Turns a practitioner's quick notes into a clean visit summary.",
    run: [
      "Read 5 quick notes from today's visits",
      'Wrote a clean summary for each visit',
      'Saved the summaries to the patient records',
    ],
  },
  {
    id: 4,
    name: 'Referral letters',
    team: 'Practitioners',
    model: 'Larch 2',
    rating: 4.5,
    installs: 618,
    apps: ['records', 'files'],
    desc: 'Drafts a referral letter from the visit record for a doctor to check.',
    run: [
      'Read the visit record and the reason for referral',
      'Drafted a letter to the receiving doctor',
      'Saved the draft in Shared files for a doctor to check',
    ],
  },
  {
    id: 5,
    name: 'Deposit chaser',
    team: 'Billing',
    model: 'Larch 2 mini',
    rating: 4.4,
    installs: 1200,
    apps: ['payments', 'diary', 'inbox'],
    desc: 'Reminds patients about unpaid deposits two days before a visit.',
    run: [
      'Found 9 unpaid deposits for visits in two days',
      'Wrote a short reminder for each patient',
      'Sent 9 reminders by email',
    ],
  },
  {
    id: 6,
    name: 'Refund checker',
    team: 'Billing',
    model: 'Larch 2',
    rating: 4.6,
    installs: 774,
    apps: ['payments', 'files'],
    desc: 'Checks each refund request against the cancellation policy.',
    run: [
      'Read 4 refund requests',
      'Checked each one against the cancellation policy',
      'Approved 3 and sent 1 to the front desk',
    ],
  },
  {
    id: 7,
    name: 'Rota gap finder',
    team: 'Managers',
    model: 'Larch 2',
    rating: 4.9,
    installs: 1500,
    apps: ['rota', 'chat'],
    desc: 'Spots days a clinic is short of staff and posts them to team chat.',
    run: [
      "Read next week's rota and diary",
      'Found 2 days that are short of staff',
      'Posted both to team chat',
    ],
  },
  {
    id: 8,
    name: 'Weekly clinic digest',
    team: 'Managers',
    model: 'Larch 2 mini',
    rating: 4.3,
    installs: 860,
    apps: ['diary', 'payments', 'chat'],
    desc: "Sends each clinic manager a short summary of the week's bookings.",
    run: [
      "Counted this week's bookings at each clinic",
      'Wrote a short summary for each manager',
      'Sent 5 digests by email',
    ],
  },
];

export const agentOf = (id: number) => AGENTS.find((a) => a.id === id);

export type Where = { readonly id: string; readonly name: string; readonly hint: string };

export const WHERES: ReadonlyArray<Where> = [
  { id: 'all', name: 'All Fernhill clinics', hint: '5 clinics, 64 people' },
  { id: 'harbour', name: 'Harbour Street', hint: '14 people' },
  { id: 'mill', name: 'Mill Lane', hint: '11 people' },
];

export const whereName = (id: string) => WHERES.find((w) => w.id === id)?.name ?? id;

export const installsText = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

export const BEATS_PER_STEP = 3;
export const ALLOW_BEATS = 2;
export const INSTALL_BEATS = 4;

/** Beats a whole sample run takes. */
export const previewTotal = (a: Agent) => a.run.length * BEATS_PER_STEP;

/** The agents whose name, description or apps hold the search words. */
export const searchAgents = (query: string) => {
  const q = query.trim().toLowerCase();
  return AGENTS.filter(
    (a) =>
      q === '' ||
      a.name.toLowerCase().includes(q) ||
      a.desc.toLowerCase().includes(q) ||
      a.apps.some((x) => app(x).name.toLowerCase().includes(q)),
  );
};

export const inTeam = (agents: ReadonlyArray<Agent>, tab: string) =>
  tab === 'all' ? agents : agents.filter((a) => a.team === tab);
