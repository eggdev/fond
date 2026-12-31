import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Agent } from 'node:https';
import { homedir } from 'node:os';
import path from 'node:path';
import { getCACertificates } from 'node:tls';

import * as TailnetTs from '@repo/sync/types/tailnet.ts';
import stylex from '@stylexjs/unplugin/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import { bootScript } from './lib/boot-script.ts';
import { chunkModules } from './lib/chunk-modules.ts';
import { tsrsChecker } from './lib/tsrs-checker.ts';

const root = path.resolve(import.meta.dirname, '../..');
const project: string = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8')).name;
const api = new URL(process.env['DEV_API_URL'] ?? `https://api.${project}.localhost:1355`);

export function apiProxyAgent(origin: URL, env = process.env): Agent {
  const file = path.join(env['PORTLESS_STATE_DIR'] || path.join(homedir(), '.portless'), 'ca.pem');
  // Explicit CA options replace Node's defaults. Keep its system, bundled and
  // extra roots alongside the local CA, even when portless cannot inject it.
  const ca =
    origin.hostname.endsWith('.localhost') && existsSync(file)
      ? [...getCACertificates('default'), readFileSync(file, 'utf-8')]
      : undefined;
  return new Agent({ servername: origin.hostname, ...(ca ? { ca } : {}) });
}

const proxyTls = api.protocol === 'https:';
const localApi = api.hostname.endsWith('.localhost');
const proxy = {
  // Keep the target Host header and TLS server name, but dial the shared
  // proxy on loopback. Node does not consistently resolve *.localhost.
  target: {
    hostname: localApi ? '127.0.0.1' : api.hostname,
    host: api.host,
    port: Number(api.port || (proxyTls ? 443 : 80)),
    protocol: api.protocol,
  },
  changeOrigin: true,
  ...(proxyTls ? { agent: apiProxyAgent(api) } : {}),
};

/**
 * StyleX compiles the shared styles of the design system. Its rules sit in
 * cascade layers after Tailwind's preflight, so a caller's unlayered Tailwind
 * class still wins over them. The layer list names Tailwind's layers first,
 * so the order holds when the dev server loads the StyleX CSS first. In dev
 * the plugin serves that CSS and a runtime that keeps it current. See
 * docs/contributing/architecture/styling.md.
 */
const stylexOptions = {
  devMode: 'full',
  useCSSLayers: { before: ['properties', 'theme', 'base'], prefix: 'stylex' },
  unstable_moduleResolution: { type: 'commonJS', rootDir: root },
  aliases: { '@repo/*': [path.join(root, 'packages/*')] },
  lightningcssOptions: { minify: true },
} as const;

export default defineConfig(({ command, isPreview }) => {
  const tailnet =
    command === 'serve' && !isPreview
      ? TailnetTs.tailnetHost(process.env['DEV_TAILNET_HOST'])
      : undefined;
  return {
    resolve: {
      alias: {
        '@': import.meta.dirname,
        '@repo': path.join(root, 'packages'),
        '@features': path.join(root, 'features'),
        '@tools': path.join(root, 'tools'),
      },
    },
    server: {
      allowedHosts: [
        ...(process.env['SYNC_ORIGINS'] ?? '')
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
          .map((origin) => new URL(origin).hostname),
        ...(tailnet ? [tailnet] : []),
      ],
      host: process.env['HOST'] ?? '127.0.0.1',
      ...(process.env['PORT'] ? { port: Number(process.env['PORT']), strictPort: true } : {}),
      proxy: {
        '/sync': { ...proxy, ws: true },
        '/api/auth': proxy,
        '/api/workout': proxy,
        '/mcp': proxy,
      },
    },
    // Prebundle the StyleX runtime, Effect entrypoints, and client libraries up
    // front so the first journey navigation never stalls or reloads mid-bundle.
    optimizeDeps: {
      include: [
        '@stylexjs/stylex',
        'athleticstandard/core',
        'culori',
        'd3-shape',
        'date-fns',
        'date-fns/locale/en-US',
        'date-fns/locale/fr',
        'date-fns/locale/ja',
        'effect',
        'effect/Array',
        'effect/Function',
        'effect/Order',
        'effect/crypto',
        'effect/http',
        'effect/persistence',
        'effect/reactivity',
        'effect/rpc',
        'effect/rpc/RpcClientError',
        'effect/socket',
        'effect/ui',
        'effect/ui/UiStruct',
        'effect/ui/View',
        'effect/ui/html',
        'effect/ui/kit',
        'lucide',
      ],
    },
    build: { outDir: 'dist/client', manifest: true },
    plugins: [
      stylex(stylexOptions),
      tailwindcss(),
      tsrsChecker(root),
      chunkModules(root),
      {
        name: 'clutch:boot-document',
        transformIndexHtml: (html) =>
          html.replace('<!-- boot-script -->', `<script>${bootScript}</script>`),
      },
      {
        name: 'fond:kinetic-taste-lab-save',
        configureServer(server) {
          const target = path.join(root, 'apps/web/src/gallery-lab-kinetic-saved.json');
          server.ws.on('fond:save-kinetic-taste', (data: unknown) => {
            writeFileSync(target, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
          });
        },
      },
    ],
  };
});
