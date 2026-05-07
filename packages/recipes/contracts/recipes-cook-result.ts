export interface RecipesCookResult {
  readonly recipe: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly description: string | null;
    readonly source: string;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly prepChecklist: readonly {
    readonly position: number;
    readonly text: string;
  }[];
  readonly cookSteps: readonly {
    readonly position: number;
    readonly text: string;
  }[];
  readonly summary: string;
  readonly deferredBecause: readonly string[];
  readonly provenance: {
    readonly actionName: "recipes.cook";
    readonly actorId: string;
    readonly householdId: string;
  };
}
