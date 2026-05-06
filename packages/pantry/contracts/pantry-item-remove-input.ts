export interface PantryItemRemoveInput {
  readonly name: string;
  readonly source: string;
  readonly eventTime?: string;
  readonly interactionId?: string | null;
}
