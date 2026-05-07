export interface SetupStatusResult {
  readonly bootstrapped: boolean;
  readonly user?: {
    readonly id: string;
    readonly email: string | null;
    readonly displayName: string;
  };
  readonly household?: { readonly id: string; readonly name?: string; readonly role: string };
  readonly pantries: readonly { readonly id: string; readonly name: string }[];
  readonly recipes: readonly { readonly id: string; readonly name: string }[];
  readonly provenance: { readonly actionName: "setup.status"; readonly mode: "local-dev" };
}
