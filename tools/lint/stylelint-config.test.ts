import { expect, test } from 'bun:test';
import path from 'node:path';

import stylelint from 'stylelint';

const configFile = path.resolve(import.meta.dir, '../../stylelint.config.ts');

async function rulesFor(code: string): Promise<string[]> {
  const { results } = await stylelint.lint({ code, configFile });
  return results.flatMap((result) => result.warnings.map((warning) => warning.rule));
}

test('motion lint accepts compositor transitions, short paint changes and speed tokens', async () => {
  expect(
    await rulesFor(`
      :root { --speed-instant: 0s; --speed-quick: 0.1s; --speed-fade-out: 150ms; --speed-slow: .35s; --speed-drawer: 500ms; }
      .row:hover { background-color: red; transition: background-color var(--speed-quick); }
      .arrow { transition: transform var(--speed-fade-out), opacity var(--speed-quick) ease-out; }
      .dialog { animation: fade-in var(--speed-slow) cubic-bezier(0.2, 0, 0, 1); }
      @keyframes fade-in { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; } }
    `),
  ).toEqual([]);
});

test('motion lint rejects layout animation, transition all, literal durations and slow tokens', async () => {
  expect(await rulesFor('.row { transition: margin-left var(--speed-quick); }')).toEqual([
    'plugin/no-low-performance-animation-properties',
  ]);
  expect(await rulesFor('@keyframes slide { to { width: 10px; } }')).toEqual([
    'plugin/no-low-performance-animation-properties',
  ]);
  expect(await rulesFor('.row { transition: all var(--speed-quick); }')).toEqual([
    'plugin/no-low-performance-animation-properties',
  ]);
  expect(await rulesFor('.row { transition-property: all; }')).toEqual([
    'plugin/no-low-performance-animation-properties',
  ]);
  expect(await rulesFor('.row { transition: opacity 150ms; }')).toEqual([
    'declaration-property-value-disallowed-list',
  ]);
  expect(await rulesFor('.row { animation-duration: .2s; }')).toEqual([
    'declaration-property-value-disallowed-list',
  ]);
  expect(await rulesFor(':root { --speed-slow: 0.4s; --speed-drag: 400ms; }')).toEqual([
    'declaration-property-value-allowed-list',
    'declaration-property-value-allowed-list',
  ]);
  expect(await rulesFor(':root { --speed-drawer: 501ms; }')).toEqual([
    'declaration-property-value-allowed-list',
  ]);
});

test('each motion lint message says what to use instead and why', async () => {
  const { results } = await stylelint.lint({
    code: '.a { transition: margin-left 150ms; } :root { --speed-slow: 0.4s; }',
    configFile,
  });
  const texts = results.flatMap((result) => result.warnings.map((warning) => warning.text));
  expect(texts).toHaveLength(3);
  for (const text of texts) {
    expect(text).toMatch(/\b(?:Animate|Use|Keep)\b[^.]*, because /u);
  }
  expect(texts.join('\n')).toContain('`transition: margin-left 150ms` sets its own time.');
  expect(texts.join('\n')).toContain('`--speed-slow: 0.4s` is too slow.');
});

test('reduced motion sets every speed token of the theme to zero, the drawer too', async () => {
  const css = await Bun.file(
    path.resolve(import.meta.dir, '../../packages/design-system/ui/theme.css'),
  ).text();
  const declared = new Set([...css.matchAll(/--speed-[\w-]+(?=:)/gu)].map((match) => match[0]));
  const block =
    /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
  const reduced = [...block.matchAll(/(--speed-[\w-]+):\s*([^;]+);/gu)];
  expect(reduced.map((match) => match[1]).toSorted()).toEqual([...declared].toSorted());
  expect(reduced.filter((match) => !/^0m?s$/u.test(match[2]?.trim() ?? ''))).toEqual([]);
  // Stylelint also lets the drawer be 0s, so the full-motion value is held here.
  expect(css.replace(block, '')).toContain('--speed-drawer: 500ms;');
  expect(await rulesFor(':root { --speed-drawer: 0s; }')).toEqual([]);
});
