import type { BudgetTeam } from '@repo/design-system/ui/block-budget-variance-options';

/** Sample spend for BlockBudgetVariance, for the gallery, the tests and the journeys. */
export type PeriodId = 'month' | 'quarter' | 'ytd';

/** The three periods the picker offers. */
export const PERIODS: ReadonlyArray<{ readonly value: PeriodId; readonly label: string }> = [
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'ytd', label: 'Year to date' },
];

/** Budgets are monthly: a quarter is four months, the year to date ten. */
const MONTHS: Readonly<globalThis.Record<PeriodId, number>> = { month: 1, quarter: 4, ytd: 10 };
const COLUMN: Readonly<globalThis.Record<PeriodId, 0 | 1 | 2>> = { month: 0, quarter: 1, ytd: 2 };

export const PERIOD_NAME: Readonly<globalThis.Record<PeriodId, string>> = {
  month: 'October 2026',
  quarter: 'July to October 2026',
  ytd: 'January to October 2026',
};

export const isPeriod = (value: string): value is PeriodId =>
  value === 'month' || value === 'quarter' || value === 'ytd';

type Line = {
  readonly name: string;
  readonly budget: number;
  /** Month, quarter, year to date. */
  readonly actual: readonly [number, number, number];
};

type Team = {
  readonly id: string;
  readonly name: string;
  readonly lines: ReadonlyArray<Line>;
};

const TEAMS: ReadonlyArray<Team> = [
  {
    id: 'product',
    name: 'Product and engineering',
    lines: [
      { name: 'Salaries and benefits', budget: 612_000, actual: [593_640, 2_425_500, 5_997_600] },
      { name: 'Cloud hosting', budget: 84_000, actual: [101_600, 383_000, 907_200] },
      { name: 'Contractors', budget: 46_000, actual: [40_500, 187_700, 437_000] },
      { name: 'Tools and licences', budget: 21_000, actual: [21_840, 81_500, 195_300] },
    ],
  },
  {
    id: 'success',
    name: 'Clinic success',
    lines: [
      { name: 'Salaries and benefits', budget: 238_000, actual: [242_770, 961_500, 2_356_200] },
      { name: 'Onboarding visits', budget: 31_000, actual: [42_160, 151_300, 344_100] },
      { name: 'Support software', budget: 12_500, actual: [11_750, 48_000, 122_500] },
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    lines: [
      { name: 'Paid search', budget: 96_000, actual: [77_760, 337_900, 883_200] },
      { name: 'Events and trade shows', budget: 38_000, actual: [16_000, 199_100, 402_800] },
      { name: 'Salaries and benefits', budget: 174_000, actual: [172_280, 682_100, 1_687_800] },
    ],
  },
  {
    id: 'operations',
    name: 'Operations',
    lines: [
      { name: 'Office rent', budget: 58_000, actual: [58_000, 232_000, 580_000] },
      { name: 'Insurance', budget: 17_000, actual: [19_000, 74_100, 176_800] },
      { name: 'Legal and audit', budget: 26_000, actual: [16_400, 88_400, 306_800] },
    ],
  },
  {
    id: 'people',
    name: 'People',
    lines: [
      { name: 'Hiring fees', budget: 44_000, actual: [65_100, 209_400, 400_400] },
      { name: 'Training', budget: 15_000, actual: [10_650, 46_200, 129_000] },
      { name: 'Team events', budget: 9000, actual: [4950, 32_400, 86_400] },
    ],
  },
];

/** The teams with their budget and spend for one period, as a caller passes them. */
export const teamsFor = (period: PeriodId): ReadonlyArray<BudgetTeam> =>
  TEAMS.map((team) => ({
    id: team.id,
    name: team.name,
    lines: team.lines.map((line) => ({
      name: line.name,
      budget: line.budget * MONTHS[period],
      actual: line.actual[COLUMN[period]],
    })),
  }));
