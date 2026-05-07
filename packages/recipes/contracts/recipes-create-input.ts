export interface RecipesCreateInput {
  readonly name: string;
  readonly description?: string | null;
  readonly notes?: string | null;
  readonly ingredients?: readonly string[];
  readonly steps?: readonly string[];
}
