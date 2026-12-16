export type ComparisonFeature = {
  readonly label: string;
  /** Whether each tier, in order, includes the feature. */
  readonly values: ReadonlyArray<boolean>;
};

/** The grid's generic words, in English by default. */
export type ComparisonTableLabels = {
  /** The header of the feature column. */
  readonly feature: string;
  readonly included: string;
  readonly excluded: string;
};

export const comparisonTableLabels: ComparisonTableLabels = {
  feature: 'Feature',
  included: 'Included',
  excluded: 'Not included',
};

/** A feature grid: a header of tiers, then a mark per feature and tier. */
export type ComparisonTableOptions = {
  /** The tiers or plans, as column headers. */
  readonly tiers: ReadonlyArray<string>;
  readonly features: ReadonlyArray<ComparisonFeature>;
  /** The table's accessible name, such as "Plan features". */
  readonly label: string;
  readonly labels?: Partial<ComparisonTableLabels> | undefined;
  readonly className?: string | undefined;
};
