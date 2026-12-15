export function apiOrigin(origin: string | undefined): string {
  if (!origin) {
    throw new Error('Set EXPO_PUBLIC_API_ORIGIN before building the native app.');
  }
  const url = new URL(origin);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('EXPO_PUBLIC_API_ORIGIN must be an absolute HTTP or HTTPS origin.');
  }
  return `${url.origin}${url.pathname.replace(/\/+$/u, '')}`;
}

export function syncUrl(origin: string | undefined): string {
  const url = new URL(apiOrigin(origin));
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/$/u, '')}/sync`;
  return url.href;
}
