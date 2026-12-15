/** A run of a recommendation's text: plain, or a code chip. */
export type RecommendationPart = string | { readonly code: string };

export type RecommendationOption = {
  readonly key: string;
  /** The recommendation's text, with code chips. */
  readonly body: ReadonlyArray<RecommendationPart>;
  readonly short: string;
  /** Confidence bars lit, 0 to 3. */
  readonly signal: number;
  readonly label: string;
  readonly cta: string;
};

export const defaultRecommendationQuestion = 'Want me to place this restock order?';

/** The options a recommendation card shows when it is given none. */
export const defaultRecommendationOptions: ReadonlyArray<RecommendationOption> = [
  {
    key: 'high',
    body: [
      'Reorder waffle cones from ',
      { code: 'cone_king' },
      ' with lead time ',
      { code: '7_days' },
      '.',
    ],
    short: 'Reorder from cone_king, 7-day lead',
    signal: 3,
    label: 'High confidence',
    cta: 'Accept',
  },
  {
    key: 'review',
    body: ['Switch vanilla to ', { code: 'vanilla_madagascar' }, ' for peak season.'],
    short: 'Switch to vanilla_madagascar',
    signal: 2,
    label: 'Needs review',
    cta: 'Configure',
  },
  {
    key: 'none',
    body: ['Fall back to a full restock across every SKU.'],
    short: 'Full restock across every SKU',
    signal: 0,
    label: 'No signal',
    cta: 'Accept full restock',
  },
];

/** The options of `RecommendationCard`. Web and native take the same shape. */
export type RecommendationCardOptions<M> = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly question?: string | undefined;
  readonly options?: ReadonlyArray<RecommendationOption> | undefined;
  readonly className?: string | undefined;
  /** Runs when the primary action confirms the shown recommendation. */
  readonly onAccept?: ((option: RecommendationOption) => M | undefined) | undefined;
  /** Runs when "Dismiss" is pressed. */
  readonly onDismiss?: ((option: RecommendationOption) => M | undefined) | undefined;
};
