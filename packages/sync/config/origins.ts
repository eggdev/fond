import * as Tailnet from '@repo/sync/types/tailnet';
import { Config, Option } from 'effect';

/**
 * Set SYNC_ORIGINS to a comma-separated list of exact origins in deployed
 * environments. With no list, sync accepts loopback origins only.
 */
export const syncOrigins = Config.option(Config.String('SYNC_ORIGINS')).pipe(
  Config.map((value) =>
    value.pipe(
      Option.flatMap((list) => {
        const parsed = list
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);
        return parsed.length > 0 ? Option.some(parsed) : Option.none();
      }),
    ),
  ),
);

export const devTailnetHost = Config.all({
  environment: Config.String('APP_ENV').pipe(Config.withDefault('production')),
  host: Config.String('DEV_TAILNET_HOST').pipe(Config.withDefault('')),
}).pipe(
  Config.map(({ environment, host }) =>
    environment === 'development' ? Tailnet.tailnetHost(host) : undefined,
  ),
);

const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Whether a socket request from `origin` may open. A browser always sends
 * `Origin` on a WebSocket request, so a request with no origin is not a
 * cross-site socket from a page, and it passes.
 */
export function originAllowed(
  origin: string | undefined,
  allowed: Option.Option<ReadonlyArray<string>>,
  tailnet?: string,
): boolean {
  if (origin === undefined || Tailnet.isTailnetOrigin(origin, tailnet)) {
    return true;
  }
  if (Option.isSome(allowed)) {
    return allowed.value.includes(origin);
  }
  if (!URL.canParse(origin)) {
    return false;
  }
  const { hostname } = new URL(origin);
  return loopbackHosts.has(hostname) || hostname.endsWith('.localhost');
}
