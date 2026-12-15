import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import { CircleCheck, CircleX, TriangleAlert } from 'lucide';

export type Risk = 'low' | 'medium' | 'high';

type Arg = {
  readonly label: string;
  readonly value: string;
  readonly editable: boolean;
};

export type Request = {
  readonly id: string;
  readonly agent: string;
  readonly model: string;
  readonly ago: string;
  readonly risk: Risk;
  readonly title: string;
  readonly tool: string;
  readonly why: string;
  readonly args: ReadonlyArray<Arg>;
};

export const REQUESTS: ReadonlyArray<Request> = [
  {
    id: 'r1',
    agent: 'Reminder agent',
    model: 'Larch 2',
    ago: '2 min ago',
    risk: 'medium',
    title: 'Send reminder texts to 42 patients',
    tool: 'messages.send_batch',
    why: "Tomorrow's 42 morning visits at Harbour Street have no confirmation yet. Last month, a reminder the evening before cut no-shows by a third.",
    args: [
      { label: 'Clinic', value: 'Harbour Street', editable: false },
      { label: 'Recipients', value: '42 patients', editable: false },
      { label: 'Send at', value: '17:30 today', editable: true },
      { label: 'Message', value: 'Short visit reminder', editable: true },
    ],
  },
  {
    id: 'r2',
    agent: 'Diary agent',
    model: 'Larch 2 mini',
    ago: '6 min ago',
    risk: 'high',
    title: "Move Dr Okafor's Thursday visits",
    tool: 'diary.reschedule',
    why: 'Dr Okafor is on leave on Thursday. Eleven visits need a new slot, and Dr Brennan has free time on the same day at the same clinic.',
    args: [
      { label: 'Practitioner', value: 'Dr Amara Okafor', editable: false },
      { label: 'Visits', value: '11 on Thu 12 Nov', editable: false },
      { label: 'Move to', value: 'Dr Ciaran Brennan', editable: true },
      { label: 'Tell patients', value: 'Text and email', editable: false },
    ],
  },
  {
    id: 'r3',
    agent: 'Billing agent',
    model: 'Larch 2',
    ago: '14 min ago',
    risk: 'high',
    title: 'Refund a booking deposit',
    tool: 'ledger.refund',
    why: 'A patient cancelled three days ahead, inside the free cancellation window, so the clinic policy says the deposit goes back.',
    args: [
      { label: 'Patient', value: 'Sample patient 4821', editable: false },
      { label: 'Amount', value: '$40.00', editable: true },
      { label: 'Booking', value: 'FH-20931', editable: false },
      { label: 'Refund to', value: 'Original card', editable: false },
    ],
  },
  {
    id: 'r4',
    agent: 'Rota agent',
    model: 'Larch 2 mini',
    ago: '31 min ago',
    risk: 'low',
    title: 'Offer an open Saturday shift',
    tool: 'rota.offer_shift',
    why: 'Mill Lane is two nurses short on Saturday 14 November. Four nurses have asked for extra hours this month.',
    args: [
      { label: 'Clinic', value: 'Mill Lane', editable: false },
      { label: 'Shift', value: 'Sat 14 Nov, 09:00 to 13:00', editable: false },
      { label: 'Offer to', value: '4 nurses', editable: true },
    ],
  },
  {
    id: 'r5',
    agent: 'Reminder agent',
    model: 'Larch 2',
    ago: '38 min ago',
    risk: 'medium',
    title: 'Send reminder texts to 17 patients',
    tool: 'messages.send_batch',
    why: 'Seventeen patients at Mill Lane have a visit tomorrow and no confirmation. The same short reminder went out at Harbour Street last week.',
    args: [
      { label: 'Clinic', value: 'Mill Lane', editable: false },
      { label: 'Recipients', value: '17 patients', editable: false },
      { label: 'Send at', value: '17:30 today', editable: true },
      { label: 'Message', value: 'Short visit reminder', editable: true },
    ],
  },
];

const emptyRequest: Request = {
  id: '',
  agent: '',
  model: '',
  ago: '',
  risk: 'low',
  title: '',
  tool: '',
  why: '',
  args: [],
};

/** The request with an id: the ids come from `REQUESTS`, so one is always found. */
export const requestById = (id: string): Request =>
  REQUESTS.find((r) => r.id === id) ?? REQUESTS[0] ?? emptyRequest;

type RiskLook = {
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
  /** The dot before a waiting request. */
  readonly dot: string;
  /** The text of the label. */
  readonly ink: string;
  /** The tint behind the pill. */
  readonly pill: string;
  /** The hairline round the pill: its ink at 20%. */
  readonly ring: string;
};

export const RISK: Readonly<globalThis.Record<Risk, RiskLook>> = {
  low: {
    label: 'Low risk',
    icon: CircleCheck,
    dot: 'oklch(79.2% 0.209 151.711)',
    ink: BlockColors.hueColors.green.ink,
    pill: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.15),
    ring: BlockColors.withAlpha(BlockColors.hueColors.green.ink, 0.2),
  },
  medium: {
    label: 'Medium risk',
    icon: TriangleAlert,
    dot: BlockColors.hueColors.amber.ink,
    ink: BlockColors.hueColors.amber.ink,
    pill: BlockColors.withAlpha(BlockColors.hueColors.amber.fill, 0.15),
    ring: BlockColors.withAlpha(BlockColors.hueColors.amber.ink, 0.2),
  },
  high: {
    label: 'High risk',
    icon: CircleX,
    dot: BlockColors.hueColors.orange.ink,
    ink: BlockColors.hueColors.orange.ink,
    pill: BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.2),
    ring: BlockColors.withAlpha(BlockColors.hueColors.orange.ink, 0.2),
  },
};

/** The key chip on the accent button: black at 30% over the accent, with a white hairline at 10%. */
export const KBD_ON_ACCENT = { background: 'oklch(0% 0 0 / 0.3)', border: 'oklch(100% 0 0 / 0.1)' };

/** Beats an answer takes to settle. */
export const SETTLE_BEATS = 9;

export type Answer = {
  readonly id: string;
  readonly decision: 'approved' | 'denied';
  /** Beats left before the answer settles. */
  readonly left: number;
};

/** What an answer reads while it is in flight and once it has settled. */
export const answerWord = (a: Answer): string => {
  if (a.left > 0) {
    return a.decision === 'approved' ? 'Approving' : 'Denying';
  }
  return a.decision === 'approved' ? 'Approved' : 'Denied';
};

/** The new place of a step through the queue: it wraps at both ends. */
export const stepIndex = (at: number, delta: number, length: number) =>
  (((at + delta) % length) + length) % length;
