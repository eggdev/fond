import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { chromium, webkit } from '@playwright/test';

const output = process.argv[2];
assert.ok(output, 'Pass a new directory for the standalone study and captures.');
const source = await readFile(new URL('relay-portable.html.txt', import.meta.url));
assert.equal(
  createHash('sha256').update(source).digest('hex'),
  '90a2d35998e4345b00d762f1e811b7b33b383ce6e78d16fefcc1670d338e146a',
  'Study 06 has changed. Check the source before running it.',
);
await mkdir(output);
const file = path.join(output, 'relay-portable.html');
await writeFile(file, source);

async function inspect(browser, width) {
  const phone = width < 900;
  const page = await browser.newPage({
    viewport: { width, height: phone ? 844 : 900 },
    isMobile: phone,
    hasTouch: phone,
    offline: true,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const capture = async (state) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(output, `${browser.browserType().name()}-${width}-${state}.png`),
      animations: 'disabled',
    });
  };
  await page.goto(pathToFileURL(file).href);
  const issues = page.getByTestId('issues');
  const row = page.getByTestId('issue-exports');
  await issues.click();
  await row.waitFor();
  await capture('list');
  if (phone) {
    await page.locator('.finder').tap();
    const input = page.locator('.search input');
    assert.ok(await input.evaluate((node) => node === document.activeElement));
    await input.fill('Improve exports');
    await page.locator('.return-list').tap();
    assert.equal(await input.inputValue(), '');
  }
  await row.click();
  await page.getByTestId('issue-detail').waitFor();
  await capture('detail');
  if (phone) {
    const sheet = page.locator('dialog.issueSheet[open]');
    await sheet.locator('.sheetMore').tap();
    const menu = sheet.locator('.sheetMenu');
    await menu.waitFor();
    await capture('more');
    for (const element of [sheet, sheet.locator('.sheetBar'), menu]) {
      assert.ok(
        await element.evaluate((node) => {
          const box = node.getBoundingClientRect();
          return (
            box.left >= -1 &&
            box.right <= innerWidth + 1 &&
            node.scrollWidth <= node.clientWidth + 1
          );
        }),
        'Sheet or menu overflows horizontally',
      );
    }
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.ok(await sheet.isVisible());
    await sheet.locator('.workNotes button').first().tap();
    await sheet.getByText('Weekly activity summary', { exact: true }).waitFor();
    await sheet.locator('.sheetPrev').tap();
    await sheet.getByText('Improve exports', { exact: true }).waitFor();
    const pull = async (distance) => {
      const bar = await sheet.locator('.sheetBar').boundingBox();
      assert.ok(bar);
      await page.mouse.move(165, bar.y + 12);
      await page.mouse.down();
      await page.mouse.move(165, bar.y + 12 + distance, { steps: 8 });
      await page.mouse.up();
    };
    await pull(30);
    assert.ok(await sheet.isVisible());
    await pull(135);
    await sheet.waitFor({ state: 'hidden' });
    await page.evaluate(() => window.scrollTo(0, 220));
    const y = await page.evaluate(() => scrollY);
    assert.ok(y > 0);
    await page.locator('.workLine .row').nth(5).tap();
    await sheet.waitFor();
    await page.touchscreen.tap(180, 34);
    await sheet.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => scrollY), y);
  }
  assert.deepEqual(errors, []);
  await page.close();
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [1440, 390, 320]) {
      await inspect(browser, width);
      console.log(engine.name(), width, 'passed');
    }
  } finally {
    await browser.close();
  }
}
console.log(path.resolve(output));
