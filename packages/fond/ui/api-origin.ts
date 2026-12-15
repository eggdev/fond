let configuredOrigin = '';
let configuredAuthToken: string | null = null;

/** Sets the API origin used by non-browser hosts (such as native) for Fond HTTP routes. */
export function setApiOrigin(origin: string): void {
  configuredOrigin = origin.replace(/\/$/u, '');
}

/** Sets the Bearer token sent with Fond HTTP requests on non-browser hosts. */
export function setAuthToken(token: string | null): void {
  const trimmed = token?.trim() ?? '';
  configuredAuthToken = trimmed.length > 0 ? trimmed : null;
}

/** Returns Authorization headers for Fond HTTP requests when a Bearer token is configured. */
export function authHeaders(): globalThis.Record<string, string> {
  return configuredAuthToken ? { authorization: `Bearer ${configuredAuthToken}` } : {};
}

/** Resolves a Fond API path against the configured origin (or keeps it relative on web). */
export function apiUrl(pathname: `/${string}`): string {
  return configuredOrigin ? `${configuredOrigin}${pathname}` : pathname;
}
