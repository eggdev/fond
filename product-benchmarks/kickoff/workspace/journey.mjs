import assert from 'node:assert/strict';

async function search(page, query) {
  const input = page.getByTestId('search');
  if (!(await input.isVisible())) {
    await page.getByTestId('open-search').click();
  }
  await input.fill(query);
}

export function latestAnswer(page, hasText) {
  return page.getByTestId('result').last().filter({ hasText });
}

export async function latency(page, origin) {
  const start = performance.now();
  await page.goto(origin);
  await page.getByTestId('issue-exports').waitFor();
  await page.getByText('Keyboard shortcuts', { exact: true }).first().waitFor();
  const readyMs = performance.now() - start;
  const query = performance.now();
  await search(page, 'exports');
  await page.getByTestId('issue-exports').waitFor();
  await page.getByText('Keyboard shortcuts', { exact: true }).first().waitFor({ state: 'hidden' });
  await page.getByTestId('issue-exports').waitFor();
  return { readyMs, searchMs: performance.now() - query };
}

export async function journey({ page, origin, capture, extension, user }) {
  const el = (id) => page.getByTestId(id);
  const click = (id) => el(id).click();
  const text = async (id, value) => {
    await el(id).filter({ hasText: value }).waitFor();
  };
  const ask = async (prompt) => {
    await el('prompt').fill(prompt);
    await click('send');
  };
  await page.goto(`${origin}/?fail=1`);
  await click('issues');
  await el('issue-exports').waitFor();
  await capture('issues');
  await search(page, 'exports');
  await click('issue-exports');
  await text('issue-detail', 'Improve exports');
  await text('issue-status', /^Open$/iu);
  await capture('detail');
  await click('back');
  assert.equal(await el('search').inputValue(), 'exports');
  await click('projects');
  await click('project-reporting');
  await text('project-detail', 'Reporting');
  await click('profile');
  await el('display-name').fill(`Avery ${user}`);
  await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/profile' &&
        response.request().method() !== 'GET' &&
        response.ok(),
    ),
    click('save-profile'),
  ]);
  await page.reload();
  await click('profile');
  await page.waitForFunction(
    (name) => document.querySelector('[data-testid=display-name]')?.value === name,
    `Avery ${user}`,
  );
  await capture('profile');
  await click('assistant');
  await ask('Find open issues about exports');
  await text('match-exports', 'Improve exports');
  await click('match-exports');
  await text('issue-detail', 'Improve exports');
  await click('assistant');
  await ask('Close Improve exports');
  await text('proposal', 'Improve exports');
  await capture('proposal');
  await click('cancel');
  await click('issues');
  await click('issue-exports');
  await text('issue-status', /^Open$/iu);
  await click('assistant');
  await ask('Close Improve exports');
  await click('confirm');
  await el('error').waitFor();
  await capture('refusal');
  const response = await page.request.get(new URL('/api/items', origin).href, { maxRedirects: 0 });
  const current = await response.json();
  assert.equal(current.items.find((row) => row.title === 'Improve exports')?.status, 'Open');
  await click('retry');
  await latestAnswer(page, /closed/iu).waitFor();
  await page.reload();
  await click('issues');
  await click('issue-exports');
  await text('issue-status', /^Closed$/iu);
  await capture('closed');
  await click('assistant');
  await ask('Find open issues about exports');
  await latestAnswer(page, /no matching|no open|0 matches|nothing found/iu).waitFor();
  assert.equal(await el('result').last().getByTestId('match-exports').count(), 0);
  if (extension) {
    await click('issues');
    await search(page, 'exports');
    await click('save-search');
    await el('search-name').fill('Shipping');
    await click('confirm-save');
    await el('saved-search').waitFor();
    await page.reload();
    await click('issues');
    await search(page, '');
    await click('saved-search');
    assert.equal(await el('search').inputValue(), 'exports');
    await el('issue-exports').waitFor();
    await capture('added-feature');
    await click('remove-search');
    await el('saved-search').waitFor({ state: 'hidden' });
    await page.reload();
    await click('issues');
    await el('issue-exports').waitFor();
    assert.equal(await el('saved-search').count(), 0);
  }
}

export function validResponse(route, body) {
  if (route === '/api/profile') {
    return typeof body.displayName === 'string' && !!body.displayName.trim();
  }
  return (
    body.total === 10_000 &&
    Array.isArray(body.items) &&
    body.items.length >= 2 &&
    body.items.length <= 100 &&
    body.items.every((row) => row.title && row.id)
  );
}

export async function checkIsolation(origin) {
  for (const user of [1, 2, 3]) {
    const get = async (path) => {
      const response = await fetch(new URL(path, origin), {
        headers: { 'x-user-id': `user-${user}` },
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
      });
      return response.json();
    };
    const profile = await get('/api/profile');
    if (user < 3) {
      assert.equal(profile.displayName, `Avery ${user}`);
    } else {
      assert.ok(!['Avery 1', 'Avery 2'].includes(profile.displayName));
    }
    const tail = await get('/api/items?offset=9999');
    assert.equal(tail.items.length, 1);
    const head = await get('/api/items');
    assert.ok(!head.items.some((item) => item.id === tail.items[0].id));
    const item = head.items.find((row) => row.title === 'Improve exports');
    assert.equal(item.status, user < 3 ? 'Closed' : 'Open');
  }
}
