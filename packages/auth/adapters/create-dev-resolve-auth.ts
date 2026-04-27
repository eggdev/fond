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

  const explicitKind = headers["x-harness-subject-kind"];

  if (explicitKind === "service" || explicitKind === "system" || explicitKind === "user") {
    return explicitKind;
  }

  if (headers["x-harness-user-id"]) {
    return "user";
  }

  if (headers["x-harness-service-id"]) {
    return "service";
  }

  if (headers["x-harness-system-id"]) {
    return "system";
  }

  return undefined;
};

const getSubjectId = (input: Pick<AuthResolutionInput, "request">): string | undefined => {
  const { headers } = input.request;

  return (
    headers["x-harness-subject-id"] ??
    headers["x-harness-user-id"] ??
    headers["x-harness-service-id"] ??
    headers["x-harness-system-id"]
  );
};

const getOnBehalfOf = (input: Pick<AuthResolutionInput, "request">): AuthSubject | undefined => {
  const { headers } = input.request;
  const id = headers["x-harness-on-behalf-of-subject-id"];
  const kind = headers["x-harness-on-behalf-of-subject-kind"];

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
  const sessionId = headers["x-harness-session-id"];

  if (!sessionId) {
    return undefined;
  }

  return {
    id: sessionId,
    issuedAt: context.receivedAt ?? new Date().toISOString(),
    ...(headers["x-harness-session-expires-at"] === undefined
      ? {}
      : { expiresAt: headers["x-harness-session-expires-at"] }),
  };
};

const resolveActor = (input: AuthResolutionInput): ResolvedAuth => {
  const { headers } = input.request;
  const claims = parseClaims(headers["x-harness-auth-claims"]);
  const subjectKind = getSubjectKind(input);
  const subjectId = getSubjectId(input);
  const provider = headers["x-harness-auth-provider"] ?? "dev";
  const authenticatedHeader = parseBoolean(headers["x-harness-authenticated"]);
  const onBehalfOf = getOnBehalfOf(input);
  const session = getSession(input);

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
