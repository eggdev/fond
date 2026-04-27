import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { AuthSubject } from "@repo/auth/contracts/auth-subject";
import type { Session } from "@repo/auth/contracts/session";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";

export interface AuthResolutionInput {
  readonly request: TransportRequest;
}

export interface ResolvedAuth {
  readonly actor: Actor;
  readonly auth: AuthContext;
}

export interface IssueSessionInput {
  readonly claims?: Readonly<Record<string, unknown>>;
  readonly subject: AuthSubject;
  readonly ttlSeconds?: number;
}

export interface IssuedSession {
  readonly session: Session;
  readonly token: string;
}

export interface RevokeSessionInput {
  readonly reason?: string;
  readonly sessionId: string;
}
