export interface RecipesCheckResult {
  readonly recipe: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly description: string | null;
    readonly source: string;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly ingredients: readonly {
    readonly position: number;
    readonly text: string;
    readonly status: "in_pantry" | "missing";
    readonly matchedPantryItem?: {
      readonly id: string;
      readonly name: string;
      readonly quantityEstimate: string | null;
      readonly confidence: number;
      readonly estimatedExpirationAt: string | null;
    };
  }[];
  readonly summary: string;
  readonly coverage: {
    readonly ingredientCount: number;
    readonly inPantryCount: number;
    readonly missingCount: number;
  };
  readonly deferredBecause: readonly string[];
  readonly provenance: {
    readonly actionName: "recipes.check";
    readonly actorId: string;
    readonly householdId: string;
  };
}
