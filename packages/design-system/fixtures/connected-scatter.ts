import type {
  ScatterChannel,
  ScatterPoint,
} from '@repo/design-system/ui/block-connected-scatter-options';

/** Sample months for BlockConnectedScatter: Nov 2025 to Oct 2026, as ISO months. */
const MONTHS = globalThis.Array.from({ length: 12 }, (_, i) => {
  const m = ((10 + i) % 12) + 1;
  return `${m >= 11 ? 2025 : 2026}-${String(m).padStart(2, '0')}`;
});

const allSpend = [
  51_910, 54_170, 63_730, 57_010, 58_300, 59_530, 54_530, 51_970, 57_570, 58_780, 65_010, 65_520,
];
const allWon = [29, 28, 35, 32, 35, 38, 38, 37, 41, 39, 43, 43];
const allPayback = [14.2, 15.3, 14.7, 14.6, 13.9, 12.9, 11.8, 11.2, 10.8, 11.3, 11.2, 11.3];
const allGross = allSpend.map((s, i) => Math.round(s / (allWon[i] ?? 1) / (allPayback[i] ?? 1)));

const refWon = [9, 8, 10, 9, 11, 11, 12, 12, 13, 12, 13, 13];
const refCost = [820, 835, 810, 790, 780, 770, 760, 765, 775, 790, 780, 770];
const searchWon = [11, 11, 14, 13, 14, 15, 15, 15, 17, 16, 18, 18];
const eventCost = [2400, 2480, 2350, 2390, 2330, 2300, 2280, 2290, 2310, 2330, 2300, 2290];

const eventsWon = allWon.map((w, i) => w - (refWon[i] ?? 0) - (searchWon[i] ?? 0));
const refSpend = refWon.map((w, i) => w * (refCost[i] ?? 0));
const eventsSpend = eventsWon.map((w, i) => w * (eventCost[i] ?? 0));
const searchSpend = allSpend.map((s, i) => s - (refSpend[i] ?? 0) - (eventsSpend[i] ?? 0));

const buildSeries = (
  spend: ReadonlyArray<number>,
  won: ReadonlyArray<number>,
  grossFactor: number,
): ReadonlyArray<ScatterPoint> =>
  spend.map((s, i) => {
    const w = won[i] ?? 1;
    const gross = Math.round((allGross[i] ?? 0) * grossFactor);
    return { period: MONTHS[i] ?? '', spend: s, won: w, gross, months: s / w / gross };
  });

/** New clinics won by channel, with spend and the gross a clinic earns, month by month. */
export const scatterChannels: ReadonlyArray<ScatterChannel> = [
  {
    id: 'all',
    label: 'All',
    name: 'all channels',
    points: allSpend.map((s, i) => ({
      period: MONTHS[i] ?? '',
      spend: s,
      won: allWon[i] ?? 1,
      gross: allGross[i] ?? 0,
      months: allPayback[i] ?? 0,
    })),
  },
  {
    id: 'referrals',
    label: 'Referrals',
    name: 'referrals',
    points: buildSeries(refSpend, refWon, 0.93),
  },
  {
    id: 'search',
    label: 'Search ads',
    name: 'search ads',
    points: buildSeries(searchSpend, searchWon, 1.05),
  },
  { id: 'events', label: 'Events', name: 'events', points: buildSeries(eventsSpend, eventsWon, 1) },
];

/** The target: under $1,500 a clinic, earned back within 12 months. */
export const scatterTarget = { cost: 1500, months: 12 };
