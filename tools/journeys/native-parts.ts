import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import * as Apps from '@tools/apps';
import * as Dev from '@tools/dev';
import * as FlowParts from '@tools/journeys/flow-parts';
import type { Flow } from '@tools/journeys/flow-parts';
import * as BuildMachine from '@tools/native/build-machine';
import * as DevLink from '@tools/native/dev-link';
import type { DevServer, LinkOptions } from '@tools/native/dev-link';
import * as NativeDeviceHost from '@tools/native/device-host';
import type { DeviceHost, Result } from '@tools/native/device-host';

// The native runner runs a flow in parts on a device of the pool. The device pool refuses a
// script step, and a screenshot that it takes stays on the pool machine, so the script steps,
// the checks and the screenshots run on this machine.
// See docs/contributing/end-to-end-testing.md#native-journeys.

/**
 * The `device` object of a script step: the native commands of `agent-device`
 * that read the value of a field. Each returns true, and throws with the
 * output of the command when it fails.
 */
function deviceCommands(host: DeviceHost) {
  const run = (args: ReadonlyArray<string>) => {
    const result = host.device(args);
    if (result.exitCode !== 0) {
      throw new Error(`agent-device ${args[0] ?? ''} failed: ${result.output.trim()}`);
    }
    return true;
  };
  return {
    wait: (selector: string, ms: number) => run(['wait', selector, String(ms)]),
    gone: (selector: string, ms: number) => run(['wait', 'absent', selector, String(ms)]),
    fill: (selector: string, text: string) => {
      run(['press', selector]);
      return run(['fill', selector, text]);
    },
    press: (selector: string) => run(['press', selector]),
    submit: (selector: string) => {
      run(['press', selector]);
      return run(['keyboard', 'enter']);
    },
  };
}

/** Runs a step on this machine, and gives its error as a failed result. */
function local(step: number, act: () => void): Result {
  try {
    act();
    return { exitCode: 0, output: `Step ${step} passed.` };
  } catch (error) {
    if (error instanceof NativeDeviceHost.DeviceHostError) {
      throw error;
    }
    return { exitCode: 1, output: error instanceof Error ? error.message : String(error) };
  }
}

/** Runs one device call after the flow. A failure here only logs, so it never hides the result of the flow. */
function after(call: () => Result, what: string, log: (line: string) => void) {
  try {
    const result = call();
    if (result.exitCode !== 0) {
      log(`${what} failed: ${result.output}`);
    }
  } catch (error) {
    log(`${what} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** What an `offline` step calls: it cuts the link of the device to the dev servers, or restores it. */
export type Network = { readonly offline: (cut: boolean) => void };

/**
 * Runs the parts of one flow in order, and stops at the first that fails. Each
 * stretch of device steps goes to the device as a flow file in `parts/`. A
 * script step and a check run here, and a screenshot comes here. The output of each part
 * goes to `output.txt`, and `final-screen.png` shows the screen at the end.
 * Then a flow of one `stopApp` step stops the app, also after a failure, so no
 * app runs on after the flow.
 * Returns whether each part passed.
 */
export function runParts(
  host: DeviceHost,
  flow: Flow,
  folder: string,
  log: (line: string) => void,
  network: Network,
) {
  mkdirSync(path.join(folder, 'parts'), { recursive: true });
  const record = (output: string) => {
    appendFileSync(path.join(folder, 'output.txt'), `${output.trimEnd()}\n`);
    log(output);
  };
  const scripts = FlowParts.scriptHost(
    {},
    {
      device: deviceCommands(host),
      network: {
        offline: (cut: boolean) => {
          network.offline(cut);
          return true;
        },
      },
    },
  );
  const defined = local(0, () => scripts.define(flow.env));
  let passed = defined.exitCode === 0;
  if (!passed) {
    record(defined.output);
  }
  try {
    for (const part of passed ? flow.parts : []) {
      let result: Result;
      if (part.kind === 'device') {
        const file = path.join(
          folder,
          'parts',
          `${String(part.first).padStart(3, '0')}.maestro.yaml`,
        );
        result = local(part.first, () => {
          const commands = part.commands.map((item, index) =>
            scripts.resolved(item, part.first + index),
          );
          writeFileSync(file, FlowParts.deviceFlow(flow.config, commands));
        });
        result = result.exitCode === 0 ? NativeDeviceHost.runFlow(host, file) : result;
      } else if (part.kind === 'evalScript') {
        result = local(part.step, () => scripts.evalScript(part.script, part.step));
      } else if (part.kind === 'assertTrue') {
        const { step, condition, label } = part;
        result = local(step, () => {
          if (!scripts.assert(condition, step)) {
            throw new Error(`Step ${step} (assertTrue) failed: ${label ?? condition}`);
          }
        });
      } else {
        result = host.device(['screenshot', path.join(folder, `${part.name}.png`)]);
      }
      record(result.output);
      if (result.exitCode !== 0) {
        passed = false;
        break;
      }
    }
  } finally {
    const shot = path.join(folder, 'final-screen.png');
    after(() => host.device(['screenshot', shot]), 'The final screenshot', log);
    // `agent-device close` would end the session of the device, so a flow of one step stops the app.
    const stop = path.join(folder, 'parts', 'stop.maestro.yaml');
    after(
      () => {
        writeFileSync(stop, FlowParts.deviceFlow(flow.config, ['stopApp']));
        return NativeDeviceHost.runFlow(host, stop);
      },
      `Stopping ${flow.appId}`,
      log,
    );
  }
  return passed;
}

/** How many native runs keep their evidence. A new run removes the oldest beyond it. */
const keptRuns = 10;

/** The name that `runFolder` gives a run: its ISO time with `-` for `:`, and its platform. */
const runName = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-(?:ios|android)$/u;

/**
 * A new folder for the evidence of one run: `test-results/journeys/native/runs/<time>-<platform>/`.
 * No run removes the folder of another, except the oldest beyond the last `keptRuns`.
 */
export function runFolder(root: string, platform: string, now: Date): string {
  const runs = path.join(root, 'test-results/journeys/native/runs');
  mkdirSync(runs, { recursive: true });
  // Only a folder that a run named counts. An ISO time sorts as text, so the first names are the oldest.
  const old = readdirSync(runs)
    .filter((name) => runName.test(name))
    .toSorted();
  for (const name of old.slice(0, Math.max(0, old.length - keptRuns + 1))) {
    rmSync(path.join(runs, name), { recursive: true, force: true });
  }
  const folder = path.join(runs, `${now.toISOString().replaceAll(':', '-')}-${platform}`);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/**
 * The network of a run: the link of the device to the dev servers. An
 * `offline` step cuts it and restores it, which only the run that started the
 * forward may do: the forward of another run serves that run too. `close`
 * stops the forward when this run owns it, and leaves the forward of another
 * run as it was.
 */
export function runNetwork(
  servers: ReadonlyArray<DevServer>,
  options: LinkOptions,
  link: (
    servers: ReadonlyArray<DevServer>,
    options: LinkOptions,
  ) => boolean = DevLink.linkDevServers,
  cut: (servers: ReadonlyArray<DevServer>, options: LinkOptions) => void = DevLink.cutDevLink,
) {
  const { log } = options;
  let owned = link(servers, options);
  const network: Network = {
    offline: (down) => {
      if (!owned) {
        throw new Error(
          'Another run on this machine started the forward of the dev servers, so this run cannot go offline without cutting that run too. Stop the other native run, then run this one again.',
        );
      }
      if (down) {
        cut(servers, options);
      } else {
        owned = link(servers, options);
      }
    },
  };
  return {
    network,
    /** A failure here only logs, so it never hides the result of the run. */
    close: () => {
      try {
        if (owned) {
          cut(servers, options);
        }
      } catch (error) {
        log(error instanceof Error ? error.message : String(error));
      }
    },
  };
}

/**
 * The settings of one run. `devOrganization` gives the run an organization of its own, as on
 * web, and a `tool` step calls the API as that organization. A core journey gets neither: it
 * starts as a visitor, as on web. A debug build reaches its dev servers at their names and the
 * device port of the build machine: `RCT_jsLocation` names its bundle server, `RCT_packager_scheme` its protocol, and `devApiOrigin`
 * its API. A release build, with no `port`, holds its own bundle and API origin.
 */
export function runSettings(root: string, port: number | undefined, core: boolean) {
  const [app] = Apps.nativeApps(root);
  // The dev servers take their names from the root manifest. A repository with none has no dev server.
  const servers = existsSync(path.join(root, 'package.json')) ? Dev.devApps(root) : [];
  const client = servers.find((item) => item.folder === `apps/${app ?? ''}`);
  const api = servers.find((item) =>
    Apps.isServerApp(Apps.manifestOf(root, path.basename(item.folder))),
  );
  const organization = `journey-${Date.now().toString(36)}`;
  const at = (name: string) =>
    port === undefined ? undefined : BuildMachine.deviceUrl(Dev.urlOf(root, name), port);
  const bundle = client && at(client.name);
  const origin = api && at(api.name);
  return {
    arguments: {
      ...(core ? {} : { devOrganization: organization }),
      ...(bundle
        ? {
            RCT_jsLocation: new URL(bundle).host,
            RCT_packager_scheme: new URL(bundle).protocol.slice(0, -1),
          }
        : {}),
      ...(origin ? { devApiOrigin: origin } : {}),
    },
    ...(api
      ? {
          tools: {
            url: new URL('/mcp', Dev.urlOf(root, api.name)).href,
            headers: core ? {} : { 'x-dev-organization-id': organization },
          },
        }
      : {}),
  };
}
