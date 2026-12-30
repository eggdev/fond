import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { expect } from '@playwright/test';
import type { Browser, BrowserContext, Page, WebSocketRoute } from '@playwright/test';
import { accessible } from '@repo/journeys/testing/a11y';
import * as Inbox from '@repo/journeys/testing/inbox';
import * as Measure from '@repo/journeys/testing/measure';
import * as Motion from '@repo/journeys/testing/motion';
import { ownOrganization } from '@repo/journeys/testing/organization';
import { outcomes } from '@repo/journeys/testing/outcome';
import * as Pool from '@repo/journeys/testing/pool';
import type { PoolRow } from '@repo/journeys/testing/pool';
import { test } from '@repo/journeys/testing/test';
import { callTool } from '@repo/journeys/testing/tools';
import * as Visual from '@repo/journeys/testing/visual';
import type { Device, JourneyData, Step, Target } from '@repo/journeys/types/steps';

/**
 * The Playwright runner of a journey in data form. `journey(title, steps)`
 * registers one test, which runs each step on the browser. The first device
 * is the page of the test, and the second device is a browser context of its
 * own in the same organization, made when a step names it. A journey file
 * imports `journey` from here, and `JOURNEY_COMPILE=1` keeps it from
 * registering the test, so the native compiler can read its steps. See
 * docs/contributing/end-to-end-testing.md#data-journeys.
 */

/** The devices of a run: the page of the test, and what the second device needs. */
type Devices = { first: Page; browser: Browser; baseURL?: string; core?: boolean };

/** The locator of a target, on one page. */
function locate(page: Page, target: Target) {
  if (target.kind === 'button') {
    return page.getByRole('button', { name: target.name });
  }
  if (target.kind === 'link') {
    return page.getByRole('link', { name: target.name });
  }
  if (target.kind === 'heading') {
    const name = { name: target.name };
    return page.getByRole(
      'heading',
      target.level === undefined ? name : { ...name, level: target.level },
    );
  }
  if (target.kind === 'field') {
    if (target.value === undefined) {
      return page.getByLabel(target.label);
    }
    // The textbox with the label, and the saved value that tells two fields apart.
    return page
      .getByRole('textbox', { name: target.label })
      .and(page.locator(`[value=${JSON.stringify(target.value)}]`));
  }
  return page.getByText(target.text, { exact: true });
}

/** A field value of a pool record, as text. */
function valueText(row: PoolRow, field: string): string {
  const value = row[field];
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** The most records that one answer of a list tool holds. */
const onePage = 200;

/**
 * The values of one field that the server holds for a group, sorted. The
 * runner asks the list tool of the load function, as an agent does.
 */
async function serverValues(
  page: Page,
  step: Extract<Step, { do: 'server-holds' }>,
): Promise<string[]> {
  const answer = await callTool(page, step.tool, { id: step.id, limit: onePage });
  const items: unknown[] = globalThis.Array.isArray(answer['items']) ? answer['items'] : [];
  return items
    .map((item) => {
      const value: unknown =
        typeof item === 'object' && item !== null ? Reflect.get(item, step.field) : undefined;
      return typeof value === 'string' ? value : JSON.stringify(value);
    })
    .toSorted();
}

type RunIdentity = { email?: string; origin?: string; inboxUsed?: boolean };

function hasInboxCommand(): boolean {
  const command = JSON.parse(process.env['JOURNEY_INBOX'] ?? '[]') as ReadonlyArray<string>;
  return command.length > 0;
}

type EmailStep = Extract<Step, { do: 'email' | 'inbox-code' | 'inbox-link' }>;

async function runEmail(step: EmailStep, page: Page, identity: RunIdentity, appURL?: string) {
  if (step.do === 'email') {
    identity.origin ??= new URL(appURL ?? page.url()).origin;
    identity.email ??= `journey-${randomUUID()}@${step.domain}`;
    await locate(page, step.target).fill(identity.email);
  } else if (step.do === 'inbox-code' || step.do === 'inbox-link') {
    if (!identity.email) {
      throw new Error('Use email() before an inbox step.');
    }
    identity.inboxUsed = true;
    const value = await Inbox.arrived(identity.email, step.do === 'inbox-code' ? 'code' : 'link');
    await (step.do === 'inbox-code'
      ? locate(page, step.target).fill(value)
      : page.goto(Inbox.appInboxLink(value, identity.origin ?? 'about:blank')));
  }
}

/** Proves a motion step, and keeps its numbers in the measures. */
async function runMotion(step: Extract<Step, { do: 'motion' }>, page: Page) {
  const element = locate(page, step.target);
  const report = await Motion.expectMotion(page, {
    name: step.name,
    element,
    axis: step.axis,
    ...Motion.pressOf(page, element),
  });
  Measure.recordMotion(page, report);
}

/** Runs one step on its page. */
async function runStep(
  step: Exclude<Step, EmailStep | Extract<Step, { do: 'motion' }>>,
  pageOf: (device: Device) => Promise<Page>,
  setOffline: (page: Page, value: boolean) => Promise<void>,
): Promise<void> {
  const page = await pageOf(step.on ?? 'first');
  if (step.do === 'open') {
    await page.goto(step.path);
  } else if (step.do === 'tap') {
    await locate(page, step.target).click();
  } else if (step.do === 'fill') {
    await locate(page, step.target).fill(step.text);
  } else if (step.do === 'submit') {
    await locate(page, step.target).press('Enter');
  } else if (step.do === 'see') {
    await expect(locate(page, step.target)).toBeVisible(
      step.within === undefined ? undefined : { timeout: step.within },
    );
  } else if (step.do === 'gone') {
    await expect(locate(page, step.target)).toHaveCount(0);
  } else if (step.do === 'offline') {
    await setOffline(page, step.offline);
  } else if (step.do === 'clock') {
    const { clock } = page.context();
    await (step.paused
      ? clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000))
      : clock.resume());
  } else if (step.do === 'advance') {
    await page.context().clock.fastForward(step.ms);
  } else if (step.do === 'tool') {
    await callTool(page, step.name, step.input);
  } else if (step.do === 'settled') {
    await Pool.settled(page);
  } else if (step.do === 'server-holds') {
    // A write of the device reaches the server a moment later, so the runner asks again until it matches.
    await expect.poll(() => serverValues(page, step)).toEqual([...step.values].toSorted());
  } else if (step.do === 'holds') {
    const rows = await Pool.records(page, step.model);
    const values = rows.map((row) => valueText(row, step.field));
    expect(values.toSorted()).toEqual([...step.values].toSorted());
  } else if (step.do === 'shot') {
    await Visual.snap(page, step.name, step.style === undefined ? {} : { style: step.style });
  } else if (step.do === 'accessible') {
    await accessible(page, step.name);
  } else {
    await outcomes(page)(step.name, step.expected);
  }
}

/**
 * Whether a socket is the hot-reload socket of the Vite dev server, which its
 * client opens at `<base>?token=<token>`. When it closes, the client reloads
 * the page as soon as the server answers, and a reload drops each transaction
 * that waits for the server. No device in use has this socket.
 */
const hotReloadSocket = (url: URL) => url.searchParams.size === 1 && url.searchParams.has('token');

/**
 * WebKit leaves existing WebSockets open when setOffline blocks HTTP. Close
 * both transports of each socket of the app. The hot-reload socket stays
 * open, so an offline step never reloads the page.
 */
async function offlineControl(context: BrowserContext) {
  if (context.browser()?.browserType().name() !== 'webkit') {
    return { set: (value: boolean) => context.setOffline(value), close: () => Promise.resolve() };
  }
  let offline = false;
  const sockets = new Set<WebSocketRoute>();
  await context.routeWebSocket(
    (url) => !hotReloadSocket(url),
    async (socket): Promise<void> => {
      if (offline) {
        await socket.close();
        return;
      }
      sockets.add(socket);
      sockets.add(socket.connectToServer());
    },
  );
  const set = async (value: boolean) => {
    offline = value;
    await context.setOffline(value);
    if (value) {
      await Promise.all([...sockets].map((socket) => socket.close()));
      sockets.clear();
    }
  };
  return { set, close: () => set(true) };
}

/**
 * Runs the steps in order. The second device is made only when a step names
 * it, in the organization of the first device, and it is closed at the end.
 */
export async function runSteps(steps: ReadonlyArray<Step>, devices: Devices): Promise<void> {
  const { first, browser, baseURL } = devices;
  // A journey with a clock step owns the clock of each device, from before the
  // first page loads. Time still passes by itself, and `advance` moves it on.
  // Any other journey runs on real time: its network is real, and a clock that
  // jumps would fire the timers of a retry before the answer can come.
  const networks = new Map<BrowserContext, Awaited<ReturnType<typeof offlineControl>>>();
  const ownsNetwork = steps.some((step) => step.do === 'offline');
  const prepareNetwork = async (context: BrowserContext) => {
    if (ownsNetwork) {
      networks.set(context, await offlineControl(context));
    }
  };
  await prepareNetwork(first.context());
  const ownsClock = steps.some((step) => step.do === 'advance' || step.do === 'clock');
  if (ownsClock) {
    await first.context().clock.install();
  }
  const organization = devices.core ? undefined : await ownOrganization(first.context(), baseURL);
  let second: { close: () => Promise<void>; page: Page } | undefined;
  const pageOf = async (device: Device): Promise<Page> => {
    if (device === 'first') {
      return first;
    }
    if (second === undefined) {
      const context = await browser.newContext();
      await prepareNetwork(context);
      if (ownsClock) {
        await context.clock.install();
      }
      if (!devices.core) {
        await ownOrganization(context, baseURL, organization);
      }
      const page = await context.newPage();
      second = { close: () => context.close(), page };
    }
    return second.page;
  };
  const identity: RunIdentity = {};
  try {
    for (const step of steps) {
      if (step.do === 'email' || step.do === 'inbox-code' || step.do === 'inbox-link') {
        await runEmail(step, await pageOf(step.on ?? 'first'), identity, baseURL);
        continue;
      }
      if (step.do === 'motion') {
        await runMotion(step, await pageOf(step.on ?? 'first'));
        continue;
      }
      await runStep(step, pageOf, async (page, value) => {
        const control = networks.get(page.context());
        if (control) {
          await control.set(value);
        }
      });
    }
  } finally {
    try {
      await Promise.all([...networks.values()].map((control) => control.close()));
      await second?.close();
    } finally {
      if (identity.email && (identity.inboxUsed || hasInboxCommand())) {
        Inbox.cleanInbox(identity.email);
      }
    }
  }
}

/**
 * Declares a journey and returns its data. It registers one Playwright test
 * with the journey test kit, unless `JOURNEY_COMPILE` is `1`.
 */
export function journey(
  title: string,
  steps: ReadonlyArray<Step>,
  verifyDownload?: (bytes: Uint8Array) => Promise<void>,
): JourneyData {
  if (process.env['JOURNEY_COMPILE'] !== '1') {
    // The test is registered here, so its location is this file. The measures need the journey file, which is the first `.journey.ts` on the stack.
    const stack = new Error('The journey call, for its file.').stack ?? '';
    const file = /(?:file:\/\/)?([^\s()]+\.journey\.ts)/u.exec(stack)?.[1];
    const core = file !== undefined && Measure.coreOf(readFileSync(file, 'utf-8')) !== null;
    const annotation = file === undefined ? [] : [{ type: 'journey-file', description: file }];
    test(title, { annotation }, async ({ page, browser, baseURL }) => {
      const download = verifyDownload ? page.waitForEvent('download') : undefined;
      const run = runSteps(steps, {
        core,
        first: page,
        browser,
        ...(baseURL === undefined ? {} : { baseURL }),
      });
      if (verifyDownload && download) {
        const [archive] = await Promise.all([download, run]);
        await verifyDownload(new Uint8Array(readFileSync(await archive.path())));
      } else {
        await run;
      }
    });
  }
  return { title, steps };
}
