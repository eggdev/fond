export type Route = {
  hostname: string;
  port: number;
  pid: number;
  registeredAt?: number;
  tailscaleUrl?: string;
  tailscaleHttpsPort?: number;
  tailscaleFunnel?: boolean;
};

type ServeConfig = {
  Web?: Record<string, { Handlers?: Record<string, { Proxy?: string }> }>;
  TCP?: Record<string, { HTTPS?: boolean }>;
  AllowFunnel?: Record<string, boolean>;
  Foreground?: Record<string, ServeConfig>;
};

function tailscale(args: string[]): string {
  // Use the current environment; spawn alone keeps the one from process start.
  const binary = Bun.which('tailscale', { PATH: process.env['PATH'] ?? '' });
  if (!binary) {
    throw new Error('Could not reconcile recorded Tailscale Serve rules: tailscale is unavailable');
  }
  const result = Bun.spawnSync([binary, ...args], {
    env: process.env,
    timeout: 5000,
  });
  if (result.exitCode !== 0) {
    throw new Error(
      `Could not reconcile recorded Tailscale Serve rules: ${result.stderr.toString().trim() || 'tailscale is unavailable'}`,
    );
  }
  return result.stdout.toString();
}

function recordedAddress(route: Route) {
  const port = route.tailscaleHttpsPort;
  if (!route.tailscaleUrl || !port || route.tailscaleFunnel || !URL.canParse(route.tailscaleUrl)) {
    return;
  }
  const url = new URL(route.tailscaleUrl);
  if (
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.ts.net') ||
    Number(url.port || 443) !== port
  ) {
    return;
  }
  return { port, address: `${url.hostname}:${port}` };
}

function ownsServe(config: ServeConfig, address: string, port: number, route: Route): boolean {
  const handlers = config.Web?.[address]?.Handlers;
  return (
    !!handlers &&
    Object.keys(handlers).length === 1 &&
    handlers['/']?.Proxy === `http://127.0.0.1:${route.port}` &&
    config.TCP?.[port]?.HTTPS === true &&
    !config.AllowFunnel?.[address] &&
    Object.keys(config.Web ?? {}).filter((key) => key.endsWith(`:${port}`)).length === 1 &&
    !Object.values(config.Foreground ?? {}).some((session) => session.TCP?.[port])
  );
}

/** Recover only private rules still matching the portless registration. Never reset Serve. */
export function reconcileServe(routes: ReadonlyArray<Route>, run = tailscale): void {
  for (const route of routes) {
    const saved = recordedAddress(route);
    if (!saved) {
      continue;
    }
    const { port, address } = saved;
    const config: ServeConfig = JSON.parse(run(['serve', 'status', '--json']));
    if (ownsServe(config, address, port, route)) {
      run(['serve', '--yes', `--https=${port}`, 'off']);
    }
  }
}
