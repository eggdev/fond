import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';

const source = readFileSync(
  path.resolve(import.meta.dir, '../packages/design-system/ui/theme.css'),
  'utf-8',
);

function declarations(selector: string) {
  const start = source.indexOf(selector);
  expect(start).toBeGreaterThanOrEqual(0);
  const block = source.slice(source.indexOf('{', start), source.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/gu)].map(([, name, value]) => [name, value]),
  );
}

test('native studio colors follow the CSS overrides and inherit missing roles from the base', () => {
  const { light, dark } = NativeTokens.nativeTokens;
  expect(light.bg).not.toBe(dark.bg);
  expect(light.onAccent).not.toBe(dark.onAccent);
  expect(Object.keys(light)).toEqual(Object.keys(dark));
  const base = { ...declarations(':root {'), ...declarations('[data-studio-theme]') };
  for (const [palette, studio] of [
    [light, 'sunlit'],
    [dark, 'nocturne'],
  ] as const) {
    const colors = { ...base, ...declarations(`[data-studio-theme='${studio}']`) };
    for (const [key, value] of Object.entries(palette)) {
      const role = key.replaceAll(/[A-Z\d]/gu, (part) => `-${part.toLowerCase()}`);
      expect(value, `${studio} --${role}`).toBe(colors[role]);
    }
  }
});
