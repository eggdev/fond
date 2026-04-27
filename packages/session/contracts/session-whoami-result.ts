import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthClaims } from "@repo/auth/contracts/auth-context";
import type { AuthSubject } from "@repo/auth/contracts/auth-subject";
import type { HouseholdContext } from "@repo/auth/contracts/household-context";
import type { Session } from "@repo/auth/contracts/session";

export interface SessionWhoamiResult {
  readonly authenticated: boolean;
  readonly actor: Actor;
  readonly claims: AuthClaims;
  readonly household?: HouseholdContext;
  readonly onBehalfOf?: AuthSubject;
  readonly session?: Session;
  readonly subject?: AuthSubject;
}
