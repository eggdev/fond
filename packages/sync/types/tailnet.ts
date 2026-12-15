/** Only the development node's exact Tailscale DNS name, never a suffix or pattern. */
export function tailnetHost(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const host = value.toLowerCase().replace(/\.$/u, '');
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}ts\.net$/u.test(host) ? host : undefined;
}

export function isTailnetOrigin(origin: string, host: string | undefined): boolean {
  if (!host || !URL.canParse(origin)) {
    return false;
  }
  const url = new URL(origin);
  return url.protocol === 'https:' && url.hostname === host && origin === url.origin;
}
