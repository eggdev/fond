import { afterAll, beforeAll, expect, test } from 'bun:test';

import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import * as Motion from '@repo/journeys/testing/motion';

/**
 * The motion helper in a real Chromium, in the `journeys` CI job. Run it with
 * `mise exec -- bun test ./packages/journeys/testing/motion.browser.test.ts`.
 */

/** A page whose sheet slides 200px on `x` with `easing`, over `--speed`, which reduced motion sets to `reduced`. */
const page = (easing: string, reduced: string) => `<!doctype html><title>Sheet</title>
<style>
  :root { --speed: 200ms; }
  @media (prefers-reduced-motion: reduce) { :root { --speed: ${reduced}; } }
  #sheet { position: fixed; top: 40px; left: 0; width: 120px; height: 80px; background: #333;
    transition: translate var(--speed) ${easing}; }
  body.open #sheet { translate: 200px 0; }
</style>
<button id="open" onclick="document.body.classList.add('open')">Open</button>
<button id="close" onclick="document.body.classList.remove('open')">Close</button>
<div id="sheet" aria-label="Sheet"></div>`;

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(() => browser.close());

/** Waits until the page has drawn two more frames. */
const twoFrames = (tab: Page) =>
  tab.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );

/**
 * Proves the sheet's motion on a page made from `html`. With `drift`, the
 * sheet's box at rest moves 0.25px on `x` and the page draws it before the
 * open, as a layout that settles late does.
 */
async function sheet(html: string, drift = false) {
  const context = await browser.newContext();
  const tab: Page = await context.newPage();
  try {
    await tab.setContent(html);
    return await Motion.expectMotion(tab, {
      name: 'the sheet',
      element: tab.locator('#sheet'),
      axis: 'x',
      interaction: async () => {
        if (drift) {
          await tab.evaluate(() => {
            document.querySelector<HTMLElement>('#sheet')?.style.setProperty('left', '0.25px');
          });
          await twoFrames(tab);
        }
        await tab.locator('#open').click();
      },
      undo: async () => {
        await tab.locator('#close').click();
        await tab.evaluate(() =>
          document.querySelector<HTMLElement>('#sheet')?.style.removeProperty('left'),
        );
      },
    });
  } finally {
    await context.close();
  }
}

/** The message that proving the sheet's motion fails with, or an empty string when it holds. */
async function failure(html: string, drift = false): Promise<string> {
  try {
    await sheet(html, drift);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

test('an eased slide lands on its box, moves one way, and jumps with reduced motion', async () => {
  const motion = await sheet(page('cubic-bezier(0.2, 0, 0, 1)', '0s'));
  expect(motion.run).toMatchObject({ from: 0, to: 200, reversalPx: 0, offTargetPx: 0 });
  expect(motion.run.between).toBeGreaterThan(0);
  expect(motion.run.durationMs).toBeGreaterThan(100);
  expect(motion.run.transitions).toBe(1);
  expect(motion.reduced).toMatchObject({ between: 0, steps: 1, to: 200, transitions: 0 });
  // A jump lands between two frames, so it takes at most one frame.
  expect(motion.reduced.durationMs).toBeLessThan(20);
}, 30_000);

test('a spring that passes its end fails as a bounce, with its numbers', async () => {
  expect(await failure(page('cubic-bezier(0.3, 1.8, 0.6, 1)', '0s'))).toMatch(
    /the sheet moves back [\d.]+px on x: an overshoot or a bounce\. Numbers: /u,
  );
}, 30_000);

// The speed tokens run from 120ms (--speed-quick) up.
test.each(['120ms', '200ms'])(
  'a speed of %s that ignores reduced motion fails with the fix',
  async (reduced) => {
    expect(await failure(page('ease-out', reduced))).toMatch(
      /still animates with reduced motion \([1-9]\d* transitions, \d+ frames that moved\)\. Zero its speed token/u,
    );
  },
  30_000,
);

test('a script animation that ignores reduced motion fails, though it fires no event', async () => {
  const scripted = `<!doctype html><title>Sheet</title>
<style>#sheet { position: fixed; top: 40px; left: 0; width: 120px; height: 80px; background: #333; }</style>
<button id="open" onclick="document.querySelector('#sheet').animate([{ translate: '0 0' }, { translate: '200px 0' }], { duration: 200, easing: 'ease-out', fill: 'forwards' })">Open</button>
<button id="close" onclick="document.querySelector('#sheet').getAnimations().forEach((a) => a.cancel())">Close</button>
<div id="sheet" aria-label="Sheet"></div>`;
  expect(await failure(scripted)).toMatch(/still animates with reduced motion \([1-9]/u);
}, 30_000);

// The Tablet flake of notes-crud: its box at rest settled a fraction of a pixel before the press.
test('a resting box that settles before the jump still reads as a jump', async () => {
  const motion = await sheet(page('cubic-bezier(0.2, 0, 0, 1)', '0s'), true);
  expect(motion.reduced).toMatchObject({ from: 0, to: 200.3, transitions: 0 });
  expect(motion.reduced.between).toBeGreaterThan(0);
  expect(motion.reduced.steps).toBe(2);
}, 30_000);
