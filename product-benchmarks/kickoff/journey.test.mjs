import assert from 'node:assert/strict';
import test from 'node:test';

import { chromium } from '@playwright/test';

const { latency, latestAnswer } = await import(new URL('workspace/journey.mjs', import.meta.url));

test('measures both search layouts and grades only the latest answer', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    page.setDefaultTimeout(1500);
    for (const separate of [true, false]) {
      const html = `<button data-testid="open-search" onclick="field.hidden=false;this.hidden=true" ${separate ? '' : 'hidden'}>Search</button>
        <input id="field" data-testid="search" oninput="document.querySelector('p').hidden=!!this.value" ${separate ? 'hidden' : ''}>
        <p>Keyboard shortcuts</p><b data-testid="issue-exports">Improve exports</b>
        <div data-testid="result">No matching issues</div>
        <div data-testid="result"><a data-testid="match-exports">Improve exports</a></div>`;
      const times = await latency(page, `data:text/html,${encodeURIComponent(html)}`);
      assert.ok(times.searchMs > 0);
      assert.equal(await page.getByTestId('search').inputValue(), 'exports');
      assert.equal(await latestAnswer(page, /no matching/iu).count(), 0);
      assert.equal(await latestAnswer(page, /improve exports/iu).count(), 1);
    }
  } finally {
    await browser.close();
  }
});
