import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import { visibleChange } from '@tools/github/visible-change';

const captured = 'a'.repeat(40);
const head = 'c'.repeat(40);
const evidence = 'e'.repeat(40);
const body = `## Intent\n\nroutine: a copy fix\n\n## Screens\n\n<!-- clutch-screens head=${captured} evidence=${evidence} -->\n![home](https://github.com/eggdev/clutch/raw/${evidence}/x/notes/home-mobile-light.png)`;
const pr = { number: 7, headRefOid: head, baseRefName: 'main', body };
const changed = [{ filename: 'features/notes/web/notes-screen.ts', patch: '+a' }];

/** GitHub's compare of the captured head with the PR head, as `--jq` shapes it. */
const compare = (status: string, files: string[]) =>
  FakeRun.fake([
    [
      `gh api repos/{owner}/{repo}/compare/${captured}...${head}`,
      { out: JSON.stringify({ status, files }) },
    ],
  ]);

test('screens of an earlier head count when only docs, tests or metadata changed since', async () => {
  const gh = compare('ahead', ['docs/a.md', 'packages/design-system/ui/card.meta.ts']);
  const { screens } = await visibleChange(gh.run, pr, changed);
  expect(screens).toMatchObject({ shows: captured });
  expect(screens.refuse).toBeUndefined();
  expect(gh.calls.filter((call) => call.includes('/compare/'))).toHaveLength(1);
});

test('a screen that changed since, a rewritten branch or a diff too long to list needs new screens', async () => {
  for (const [status, files] of [
    ['ahead', ['features/notes/web/notes-screen.ts']],
    ['diverged', ['docs/a.md']],
    ['ahead', Array.from({ length: 300 }, (_, index) => `docs/${index}.md`)],
  ] as const) {
    const { screens } = await visibleChange(compare(status, [...files]).run, pr, changed);
    expect(screens.shows).toBeUndefined();
    expect(screens.refuse).toContain(`its screens show aaaaaaa, not the head ccccccc`);
  }
});

test('screens of the head need no compare', async () => {
  const gh = compare('ahead', []);
  const { screens } = await visibleChange(
    gh.run,
    { ...pr, body: body.replace(captured, head) },
    changed,
  );
  expect(screens.refuse).toBeUndefined();
  expect(gh.calls.some((call) => call.includes('/compare/'))).toBe(false);
});
