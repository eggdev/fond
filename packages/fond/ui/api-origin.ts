let configuredOrigin = '';

/** Sets the API origin used by non-browser hosts (such as native) for Fond HTTP routes. */
export function setApiOrigin(origin: string): void {
  configuredOrigin = origin.replace(/\/$/u, '');
}

/** Resolves a Fond API path against the configured origin (or keeps it relative on web). */
export function apiUrl(pathname: `/${string}`): string {
  return configuredOrigin ? `${configuredOrigin}${pathname}` : pathname;
}
