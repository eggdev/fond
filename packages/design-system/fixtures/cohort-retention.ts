import type { Cohort } from '@repo/design-system/ui/block-cohort-retention-options';

/** Sample clinic retention for BlockCohortRetention, for the gallery, the tests and the journeys. */
const COHORTS = [
  'Feb 2026',
  'Mar 2026',
  'Apr 2026',
  'May 2026',
  'Jun 2026',
  'Jul 2026',
  'Aug 2026',
  'Sep 2026',
  'Oct 2026',
] as const;

const allSize = [86, 89, 83, 98, 110, 93, 118, 122, 135];
const selfSize = [64, 71, 58, 77, 83, 69, 88, 94, 102];

const allKept: ReadonlyArray<ReadonlyArray<number>> = [
  [86, 67, 64, 60, 57, 54, 51, 49, 46],
  [89, 71, 66, 62, 59, 57, 53, 50],
  [83, 67, 63, 59, 55, 52, 49],
  [98, 80, 77, 72, 67, 63],
  [110, 90, 84, 80, 76],
  [93, 74, 69, 65],
  [118, 98, 92],
  [122, 99],
  [135],
];

const selfKept: ReadonlyArray<ReadonlyArray<number>> = [
  [64, 48, 45, 42, 39, 37, 35, 33, 31],
  [71, 55, 51, 47, 44, 42, 39, 36],
  [58, 45, 42, 39, 36, 34, 32],
  [77, 60, 57, 53, 49, 46],
  [83, 65, 60, 57, 54],
  [69, 52, 48, 45],
  [88, 69, 64],
  [94, 73],
  [102],
];

type CohortSegment = {
  readonly id: string;
  readonly label: string;
  readonly size: ReadonlyArray<number>;
  readonly kept: ReadonlyArray<ReadonlyArray<number>>;
};

const DEFAULT_COHORT_SEGMENT: CohortSegment = {
  id: 'all',
  label: 'All',
  size: allSize,
  kept: allKept,
};

const COHORT_SEGMENTS: ReadonlyArray<CohortSegment> = [
  DEFAULT_COHORT_SEGMENT,
  { id: 'self', label: 'Self-serve', size: selfSize, kept: selfKept },
  {
    id: 'sales',
    label: 'Sales-led',
    size: allSize.map((n, i) => n - (selfSize[i] ?? 0)),
    kept: allKept.map((row, i) => row.map((c, m) => c - (selfKept[i]?.[m] ?? 0))),
  },
];

export const cohortSegments = COHORT_SEGMENTS.map((s) => ({
  value: s.id,
  label: s.label,
}));

/** The cohorts of a segment, as a caller passes them. */
export const cohortsFor = (segment: string): ReadonlyArray<Cohort> => {
  const seg = COHORT_SEGMENTS.find((s) => s.id === segment) ?? DEFAULT_COHORT_SEGMENT;
  return COHORTS.map((label, i) => ({
    id: label.toLowerCase().replace(' ', '-'),
    label,
    size: seg.size[i] ?? 0,
    kept: seg.kept[i] ?? [],
  }));
};
