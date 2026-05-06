import { Effect } from "effect";

import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthClaims, AuthContext } from "@repo/auth/contracts/auth-context";
import type { AuthResolutionInput, ResolvedAuth } from "@repo/auth/contracts/auth-resolution";
import type { AuthSubject } from "@repo/auth/contracts/auth-subject";
import type { ResolveAuth } from "@repo/auth/services/resolve-auth";

const parseBoolean = (value: string | undefined): boolean | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return undefined;
};

const parseClaims = (value: string | undefined): AuthClaims => {
  if (!value) {
    return {};
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

const getSubjectKind = (
  input: Pick<AuthResolutionInput, "request">,
): AuthSubject["kind"] | undefined => {
  const { headers } = input.request;

  const explicitKind = headers["x-fond-subject-kind"];

  if (explicitKind === "service" || explicitKind === "system" || explicitKind === "user") {
    return explicitKind;
  }

  if (headers["x-fond-user-id"]) {
    return "user";
  }

  if (headers["x-fond-service-id"]) {
    return "service";
  }

  if (headers["x-fond-system-id"]) {
    return "system";
  }

  return undefined;
};

const getSubjectId = (input: Pick<AuthResolutionInput, "request">): string | undefined => {
  const { headers } = input.request;

  return (
    headers["x-fond-subject-id"] ??
    headers["x-fond-user-id"] ??
    headers["x-fond-service-id"] ??
    headers["x-fond-system-id"]
  );
};

const getOnBehalfOf = (input: Pick<AuthResolutionInput, "request">): AuthSubject | undefined => {
  const { headers } = input.request;
  const id = headers["x-fond-on-behalf-of-subject-id"];
  const kind = headers["x-fond-on-behalf-of-subject-kind"];

  if (!id || (kind !== "service" && kind !== "system" && kind !== "user")) {
    return undefined;
  }

  return {
    id,
    kind,
  };
};

const getSession = (input: Pick<AuthResolutionInput, "request">): AuthContext["session"] => {
  const { headers, context } = input.request;
  const sessionId = headers["x-fond-session-id"];

  if (!sessionId) {
    return undefined;
  }

  return {
    id: sessionId,
    issuedAt: context.receivedAt ?? new Date().toISOString(),
    ...(headers["x-fond-session-expires-at"] === undefined
      ? {}
      : { expiresAt: headers["x-fond-session-expires-at"] }),
  };
};

const getHousehold = (input: Pick<AuthResolutionInput, "request">): AuthContext["household"] => {
  const { headers } = input.request;
  const householdId = headers["x-fond-household-id"];
  const role = headers["x-fond-household-role"];

  if (!householdId || !role) {
    return undefined;
  }

  return {
    householdId,
    role,
  };
};

const resolveActor = (input: AuthResolutionInput): ResolvedAuth => {
  const { headers } = input.request;
  const claims = parseClaims(headers["x-fond-auth-claims"]);
  const subjectKind = getSubjectKind(input);
  const subjectId = getSubjectId(input);
  const provider = headers["x-fond-auth-provider"] ?? "dev";
  const authenticatedHeader = parseBoolean(headers["x-fond-authenticated"]);
  const onBehalfOf = getOnBehalfOf(input);
  const session = getSession(input);
  const household = getHousehold(input);

  if (!subjectKind || !subjectId) {
    return {
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      auth: {
        authenticated: false,
        claims,
        provider,
        onBehalfOf,
      },
    };
  }

  const subject: AuthSubject = {
    id: subjectId,
    kind: subjectKind,
  };

  const actorKind: Actor["kind"] = subjectKind === "system" ? "system" : subjectKind;
  const authenticated = authenticatedHeader ?? true;

  return {
    actor: {
      id: subjectId,
      kind: actorKind,
      subject,
    },
    auth: {
      authenticated,
      claims,
      household,
      onBehalfOf,
      provider,
      session,
      subject,
    },
  };
};

export const createDevResolveAuth = (): ResolveAuth => ({
  resolve: (input) => Effect.succeed(resolveActor(input)),
});
