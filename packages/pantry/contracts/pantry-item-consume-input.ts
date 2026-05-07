export interface PantryItemConsumeInput {
  readonly name: string;
  readonly reason: "used" | "discarded";
  readonly source: string;
  readonly eventTime?: string;
  readonly interactionId?: string | null;
}
