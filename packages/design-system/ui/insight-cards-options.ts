export type InsightCardsOptions<M> = {
  /** Tells two in one view apart. */
  readonly key?: string | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
  /** The suggested-prompt pill under the card was pressed. */
  readonly onPrompt?: ((prompt: string) => M | undefined) | undefined;
};

/** A color role. Each maps to a theme token that reads on the dark surface. */
export type InsightTone = 'info' | 'warn' | 'success' | 'error' | 'accent';

export type InsightProse = {
  readonly kind: 'text' | 'strong' | 'entity' | 'mono';
  readonly text: string;
  readonly tone?: InsightTone | undefined;
};

export type InsightBar = { readonly pct: number; readonly tone: InsightTone };

export type InsightColumn = {
  readonly index: number;
  readonly label: string;
  readonly bars: ReadonlyArray<InsightBar>;
  readonly active: boolean;
};

export type InsightSummary = {
  readonly name: string;
  readonly delta: string;
  readonly sub: string;
  readonly deltaTone: InsightTone;
  readonly dotTone: InsightTone;
};

export type InsightSegment = {
  readonly name: string;
  readonly label: string;
  readonly pct: number;
  readonly tone: InsightTone;
  readonly on: boolean;
  readonly aria: string;
};

export type InsightCard =
  | {
      readonly kind: 'compare';
      readonly summary: ReadonlyArray<InsightSummary>;
      readonly readout: string;
      readonly columns: ReadonlyArray<InsightColumn>;
    }
  | {
      readonly kind: 'anomaly';
      readonly title: string;
      readonly metric: 'spend' | 'usage';
      readonly readout: string;
      readonly columns: ReadonlyArray<InsightColumn>;
      readonly total: string;
      readonly delta: string;
      readonly note: string;
    }
  | {
      readonly kind: 'allocation';
      readonly title: string;
      readonly amount: string;
      readonly segments: ReadonlyArray<InsightSegment>;
      readonly detailTitle: string;
      readonly detail: string;
    };

export type InsightView = {
  readonly key: string;
  readonly page: number;
  readonly count: number;
  readonly prose: ReadonlyArray<InsightProse>;
  readonly pill: string;
  readonly card: InsightCard;
};
