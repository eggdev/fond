export interface SetupBootstrapResult {
  readonly user: { readonly id: string; readonly email: string; readonly displayName: string };
  readonly household: { readonly id: string; readonly name: string; readonly role: string };
  readonly pantry: { readonly id: string; readonly name: string };
  readonly localSession: { readonly id: string; readonly active: boolean };
  readonly provenance: { readonly actionName: "setup.bootstrap"; readonly mode: "local-dev" };
}
