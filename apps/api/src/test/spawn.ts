import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Access from '@repo/access/contract/access';

/** The API's folder, where its commands run. */
export const apiFolder = path.join(import.meta.dir, '..', '..');

/** Starts the API's own composition root with the probe package added, so it offers the probe's tools. */
export const probeCommand = ['bun', 'src/test/probe-main.ts'];

const folders: string[] = [];

/** Deletes the data folders of each API that `start` started. A test file runs it after each test. */
export function removeFolders() {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A free local port: the OS picks one, and the server that held it stops. */
function freePort() {
  const server = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = server;
  void server.stop(true);
  if (port === undefined) {
    throw new Error('The OS gave no free port.');
  }
  return port;
}

/**
 * Starts the real API with `command`, in the API's folder, with only these
 * API variables, over a SQLite file of its own.
 */
export function start(
  variables: globalThis.Record<string, string>,
  command = ['bun', 'src/main.ts'],
) {
  const folder = mkdtempSync(path.join(tmpdir(), 'clutch-main-'));
  folders.push(folder);
  // The API reads only the variables that the test names.
  const {
    APP_ENV: _env,
    APP_ACCESS: _access,
    DATABASE_PATH: _databasePath,
    BETTER_AUTH_SECRET: _secret,
    BETTER_AUTH_URL: _authUrl,
    ...env
  } = process.env;
  const port = freePort();
  const child = Bun.spawn(command, {
    cwd: apiFolder,
    env: {
      ...env,
      PORT: String(port),
      DATABASE_PATH: path.join(folder, 'app.sqlite'),
      ...variables,
    },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return { child, port, folder };
}

/** The exit code and output of a start that must fail. */
export async function refusal(variables: globalThis.Record<string, string>) {
  const { child } = start(variables);
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { code, output: stdout + stderr };
}

/** Waits until the API logs that it listens on `port`, which it does once it started. */
export async function listening(child: ReturnType<typeof start>['child'], port: number) {
  let output = '';
  const decoder = new TextDecoder();
  for await (const chunk of child.stdout) {
    output += decoder.decode(chunk);
    if (output.includes(`Listening on http://[::]:${port}`)) {
      return;
    }
  }
  throw new Error(
    `The API stopped before it listened:\n${output}${await new Response(child.stderr).text()}`,
  );
}

/** The development actor, which each request below claims in its headers. */
const claim = {
  'x-dev-user-id': 'user-dev',
  'x-dev-organization-id': 'org-dev',
};

/** The ID of the item that a visitor's tool call asks to add, in the general space. */
const itemId = 'visitor-item';

/** Sends one MCP `tools/call` request to the API at `port`, with optional extra headers. */
export function callTool(
  port: number,
  name: string,
  input: globalThis.Record<string, string>,
  headers: globalThis.Record<string, string> = claim,
) {
  return fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: input },
    }),
  });
}

/**
 * What a visitor meets on the API at `port`: the status of `GET /health` and
 * the access mode that it reports, the close code of the sync socket (or
 * `open` when it stays open for 2 seconds), and the status of an MCP call to
 * add an item. Each request claims the development actor in its headers, so
 * a Layer that trusted them would let it through.
 */
async function visitorView(port: number) {
  const health = await fetch(`http://127.0.0.1:${port}/health`);
  const reported: { access?: string } = JSON.parse(await health.text());
  const socket = new WebSocket(`ws://127.0.0.1:${port}/sync`, {
    headers: claim,
  });
  const closed = await Promise.race([
    new Promise<number>((resolve) => {
      socket.addEventListener('close', (event) => resolve(event.code));
    }),
    Bun.sleep(2000).then(() => 'open' as const),
  ]);
  socket.close();
  const call = await callTool(port, 'probe_add_item', {
    id: itemId,
    spaceId: Access.generalSpaceId,
    title: 'A visitor item',
  });
  return {
    health: health.status,
    access: reported.access,
    socket: closed,
    tool: call.status,
  };
}

/** Whether the general space holds the visitor's item, read through the probe's read tool as the development actor. */
async function itemAdded(port: number) {
  const call = await callTool(port, 'probe_items_of_space_get', {
    id: Access.generalSpaceId,
    record: itemId,
  });
  const answer: { result?: { isError?: boolean } } = JSON.parse(await call.text());
  return answer.result?.isError === false;
}

/** Runs `use` on the API that `start` started, once it listens, and stops it after. */
export async function whileRunning<A>(
  started: ReturnType<typeof start>,
  use: (port: number) => Promise<A>,
) {
  try {
    await listening(started.child, started.port);
    return await use(started.port);
  } finally {
    started.child.kill();
    await started.child.exited;
  }
}

/**
 * What a visitor meets on an API that runs with `variables` and the probe
 * package, and whether its tool call wrote the item. A second API in
 * development mode, over the same SQLite database, reads the item after the
 * first one stops, so a visitor who may not read still shows that nothing was
 * written.
 */
export async function visitThenRead(variables: globalThis.Record<string, string>) {
  const visit = start(variables, probeCommand);
  const view = await whileRunning(visit, visitorView);
  const reader = start(
    {
      APP_ENV: 'development',
      DATABASE_PATH: path.join(visit.folder, 'app.sqlite'),
    },
    probeCommand,
  );
  return { ...view, added: await whileRunning(reader, itemAdded) };
}
