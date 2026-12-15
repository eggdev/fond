import type {
  WaterfallAccount,
  WaterfallKind,
} from '@repo/design-system/ui/block-mrr-waterfall-options';

/** Sample revenue movement for BlockMrrWaterfall, for the gallery, the tests and the journeys. */

type MonthData = {
  readonly id: string;
  readonly label: string;
  readonly sentence: string;
  readonly start: number;
  readonly accounts: Readonly<globalThis.Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>;
};

const a = (name: string, plan: string, amount: number): WaterfallAccount => ({
  name,
  plan,
  amount,
});

const MONTHS: ReadonlyArray<MonthData> = [
  {
    id: 'jul',
    label: 'Jul',
    sentence: 'July 2026',
    start: 14_820,
    accounts: {
      new: [
        a('Ainsley Physio', 'Group', 399),
        a('Bramble Dental', 'Group', 399),
        a('Cobham Clinic', 'Practice', 149),
        a('Dunmore Eye Care', 'Practice', 149),
        a('Everleigh Health', 'Solo', 99),
      ],
      upgrades: [
        a('Farrow Clinic', 'Group', 250),
        a('Gresham Dental', 'Practice', 121),
        a('Harlow Physio', 'Practice', 100),
      ],
      returned: [a('Ingleby Clinic', 'Practice', 149)],
      downgrades: [a('Jessop Dental', 'Practice', -250), a('Kirkby Health', 'Solo', -61)],
      left: [
        a('Marlow Valley Clinic', 'Group', -399),
        a('Kestrel Health', 'Practice', -149),
        a('Larchwood Physio', 'Solo', -49),
      ],
    },
  },
  {
    id: 'aug',
    label: 'Aug',
    sentence: 'August 2026',
    start: 15_727,
    accounts: {
      new: [
        a('Lindfield Clinic', 'Group', 399),
        a('Merrow Dental', 'Practice', 149),
        a('Nettleton Physio', 'Practice', 149),
        a('Oakhurst Podiatry', 'Solo', 97),
      ],
      upgrades: [
        a('Pemberley Dental', 'Group', 250),
        a('Quarry Lane Clinic', 'Practice', 149),
        a('Ravensworth Health', 'Practice', 80),
      ],
      returned: [a('Saltmarsh Clinic', 'Practice', 149), a('Thornley Physio', 'Solo', 49)],
      downgrades: [a('Underhill Dental', 'Solo', -50), a('Vale Road Health', 'Solo', -49)],
      left: [a('Ashdown Therapy', 'Practice', -149), a('Birchfield Dental', 'Solo', -49)],
    },
  },
  {
    id: 'sep',
    label: 'Sep',
    sentence: 'September 2026',
    start: 16_901,
    accounts: {
      new: [
        a('Calder Physio', 'Group', 399),
        a('Dovecote Clinic', 'Practice', 149),
        a('Elmstead Eye Care', 'Practice', 149),
        a('Fenwick Road Practice', 'Solo', 49),
      ],
      upgrades: [
        a('Hollin Dental', 'Group', 250),
        a('Ivybridge Clinic', 'Practice', 179),
        a('Juniper Physio', 'Practice', 100),
      ],
      returned: [a('Jasper Lane Surgery', 'Solo', 49)],
      downgrades: [a('Kingsmead Clinic', 'Practice', -250), a('Lowfield Health', 'Solo', -100)],
      left: [
        a('Moorgate Family Clinic', 'Group', -399),
        a('Oldacre Dental', 'Practice', -149),
        a('Northbrook Podiatry', 'Solo', -49),
        a('Penrose Podiatry', 'Solo', -49),
      ],
    },
  },
];

const merge = (parts: ReadonlyArray<MonthData>, kind: WaterfallKind) =>
  parts.flatMap((m) => m.accounts[kind]);

/** The periods the picker offers: three months and their quarter. */
export const waterfallPeriods = [
  ...MONTHS.map((m) => ({ value: m.id, label: m.label })),
  { value: 'q3', label: 'Q3' },
];

/** A period's starting revenue, its account moves and its name, as a caller passes them. */
export const waterfallFor = (id: string) => {
  const month = MONTHS.find((m) => m.id === id);
  const parts = month === undefined ? MONTHS : [month];
  return {
    start: parts[0]?.start ?? 0,
    periodName: month?.sentence ?? 'the third quarter of 2026',
    accounts: {
      new: merge(parts, 'new'),
      upgrades: merge(parts, 'upgrades'),
      returned: merge(parts, 'returned'),
      downgrades: merge(parts, 'downgrades'),
      left: merge(parts, 'left'),
    },
  };
};
