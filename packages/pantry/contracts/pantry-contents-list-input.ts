export const pantryContentsListAttentionFilters = [
  "use_soon",
  "expired",
  "unknown",
  "low_confidence",
  "stale",
] as const;

export type PantryContentsListAttentionFilter = (typeof pantryContentsListAttentionFilters)[number];

export interface PantryContentsListInput {
  readonly attention?: PantryContentsListAttentionFilter;
  readonly category?: string;
  readonly query?: string;
}
