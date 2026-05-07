export interface RecipesShowResult {
  readonly recipe: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly description: string | null;
    readonly ingredients: readonly string[];
    readonly steps: readonly string[];
    readonly source: string;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly provenance: {
    readonly actionName: "recipes.show";
    readonly actorId: string;
    readonly householdId: string;
  };
}
