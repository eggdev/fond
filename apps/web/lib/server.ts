/**
 * Where the sync socket is, on the web: the origin of the page. The dev server
 * and a deployed host route `/sync` to the API. The native app configures its API origin separately.
 */
export function syncUrl(): string {
  const url = new URL('/sync', location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.href;
}
