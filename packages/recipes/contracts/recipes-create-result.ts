export interface RecipesCreateResult {
  readonly recipe: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly description: string | null;
    readonly ingredientCount: number;
    readonly stepCount: number;
    readonly source: string;
    readonly replayed: boolean;
  };
  readonly provenance: {
    readonly actionName: "recipes.create";
    readonly actorId: string;
    readonly householdId: string;
  };
}
