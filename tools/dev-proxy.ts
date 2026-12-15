import { existsSync, readFileSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { get as httpsGet } from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

export function portlessStateDir(env = process.env): string {
  return env['PORTLESS_STATE_DIR'] || path.join(os.homedir(), '.portless');
}

export function portlessCA(env = process.env): string | undefined {
  const file = path.join(portlessStateDir(env), 'ca.pem');
  return existsSync(file) ? file : undefined;
}

function tailscaleJson(executable: string, ...args: string[]): string | undefined {
  const result = Bun.spawnSync([executable, ...args], { timeout: 5000 });
  return result.exitCode === 0 ? result.stdout.toString() : undefined;
}

export function operatorRefusal(
  operator: unknown,
  user = os.userInfo().username,
): string | undefined {
  if (typeof operator === 'string' && operator !== user) {
    return operator ? 'current user is not the Tailscale operator' : 'no Tailscale operator is set';
  }
  return undefined;
}

/** `prefs` reads `tailscale debug prefs` only when status names no operator. */
export function linuxOperator(
  fromStatus: unknown,
  prefs: () => string | undefined,
): string | undefined {
  if (process.platform !== 'linux' || process.getuid?.() === 0) {
    return undefined;
  }
  try {
    const operator =
      typeof fromStatus === 'string' ? fromStatus : JSON.parse(prefs() ?? 'null')?.OperatorUser;
    return operatorRefusal(operator);
  } catch {
    return undefined;
  }
}

function dnsName(name: unknown) {
  return typeof name === 'string' ? name.toLowerCase().replace(/\.$/u, '') : '';
}

export type TailnetStatus = { host: string } | { reason: string };

export function tailnetStatus(
  optOut: string | undefined,
  binary: () => string | null = () => Bun.which('tailscale'),
  status: (executable: string) => string | undefined = (executable) =>
    tailscaleJson(executable, 'status', '--json'),
  operator = (executable: string, fromStatus: unknown) =>
    linuxOperator(fromStatus, () => tailscaleJson(executable, 'debug', 'prefs')),
): TailnetStatus {
  if (optOut === '0' || optOut === 'false') {
    return { reason: 'Tailscale sharing disabled' };
  }
  const executable = binary();
  if (!executable) {
    return { reason: 'Tailscale not installed' };
  }
  try {
    const value = JSON.parse(status(executable) ?? 'null');
    const host = dnsName(value?.Self?.DNSName);
    if (
      value?.BackendState !== 'Running' ||
      value.Self?.Online === false ||
      !host.endsWith('.ts.net')
    ) {
      return { reason: 'Tailscale not connected' };
    }
    const capabilities = [
      ...(value.Self.Capabilities ?? []),
      ...Object.keys(value.Self.CapMap ?? {}),
    ];
    if (!capabilities.some((cap) => typeof cap === 'string' && /(?:^|\/)https$/iu.test(cap))) {
      return { reason: 'Tailscale HTTPS certificates not enabled' };
    }
    const refused = operator(executable, value.OperatorUser);
    return refused ? { reason: `Tailscale Serve refused (${refused})` } : { host };
  } catch {
    return { reason: 'could not read Tailscale status' };
  }
}

function caOptions(file: string | undefined) {
  return file ? { ca: readFileSync(file) } : {};
}

/** A verified TLS handshake that failed only because the certificate is not trusted. */
const untrustedCertificate = new Set([
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'CERT_SIGNATURE_FAILURE',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

type Probe = 'accepted' | 'refused' | 'untrusted' | 'unreachable';

/**
 * Probe the loopback proxy, keeping the route name for both Host and TLS SNI.
 * Verification always stays on; a certificate the CA does not trust reports
 * `untrusted`, which still proves that a TLS server listens.
 */
function probeLoopback(
  url: string,
  health: string,
  accepts: (response: IncomingMessage) => boolean,
  caPath?: string,
): Promise<Probe> {
  const target = new URL(url);
  const tls = target.protocol === 'https:';
  const get = tls ? httpsGet : httpGet;
  const ca = caPath ?? portlessCA();
  return new Promise<Probe>((resolve) => {
    const request = get(
      {
        hostname: '127.0.0.1',
        port: target.port || (tls ? 443 : 80),
        path: health,
        // Vite answers / only for a request that accepts HTML.
        headers: { host: target.host, accept: 'text/html,application/json' },
        signal: AbortSignal.timeout(2000),
        ...(tls ? { servername: target.hostname, ...caOptions(ca) } : {}),
      },
      (response) => {
        response.resume();
        resolve(accepts(response) ? 'accepted' : 'refused');
      },
    );
    request.on('error', (error: NodeJS.ErrnoException) =>
      resolve(untrustedCertificate.has(error.code ?? '') ? 'untrusted' : 'unreachable'),
    );
  }).catch(() => 'unreachable' as const);
}

export async function isUp(url: string, health: string, caPath?: string): Promise<boolean> {
  return (
    (await probeLoopback(
      url,
      health,
      ({ statusCode = 0 }) => statusCode >= 200 && statusCode < 400,
      caPath,
    )) === 'accepted'
  );
}

const proxyHeader = (reply: IncomingMessage) => reply.headers['x-portless'] === '1';

/** A portless proxy answers with its header, or presents a certificate this CA does not trust. */
export async function proxyIsRunning(url: string, caPath?: string): Promise<boolean> {
  return ['accepted', 'untrusted'].includes(await probeLoopback(url, '/', proxyHeader, caPath));
}

export async function verifyProxyCA(url: string, caPath?: string) {
  if (
    url.startsWith('https:') &&
    (await probeLoopback(url, '/', proxyHeader, caPath)) !== 'accepted'
  ) {
    throw new Error(
      'The HTTPS portless proxy certificate does not match the local CA. Check PORTLESS_STATE_DIR and ca.pem, or restart the shared proxy when no checkout needs it.',
    );
  }
}

export function serveDiagnostics(stderr: ReadableStream<Uint8Array>): () => string {
  let tail = '';
  const decoder = new TextDecoder();
  void stderr.pipeTo(
    new WritableStream({
      write(bytes) {
        const chunk = decoder.decode(bytes, { stream: true });
        process.stderr.write(chunk);
        tail = (tail + chunk).slice(-4000);
      },
    }),
  );
  return () => {
    const line = stripVTControlCharacters(tail)
      .split('\n')
      .findLast((entry) => entry.includes('Error:'));
    return line?.split('Error:').at(-1)?.trim().slice(0, 140) || '';
  };
}
