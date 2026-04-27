import type { AuthSubject } from "@repo/auth/contracts/auth-subject";
import type { HouseholdContext } from "@repo/auth/contracts/household-context";
import type { Session } from "@repo/auth/contracts/session";

export type AuthClaims = Readonly<Record<string, unknown>>;

export interface AuthContext {
  readonly authenticated: boolean;
  readonly claims: AuthClaims;
  readonly household?: HouseholdContext;
  readonly onBehalfOf?: AuthSubject;
  readonly provider?: string;
  readonly session?: Session;
  readonly subject?: AuthSubject;
}
