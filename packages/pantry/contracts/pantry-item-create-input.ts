export interface PantryItemCreateInput {
  readonly name: string;
  readonly category?: string | null;
  readonly quantityEstimate?: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime?: string;
  readonly interactionId?: string | null;
}
