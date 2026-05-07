export interface RecipesListResult {
  readonly recipes: readonly {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly description: string | null;
    readonly ingredientCount: number;
    readonly stepCount: number;
    readonly source: string;
    readonly createdAt: string;
  }[];
  readonly provenance: {
    readonly actionName: "recipes.list";
    readonly actorId: string;
    readonly householdId: string;
  };
}
