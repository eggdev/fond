import { expect, test } from 'bun:test';

import * as Providers from '@/providers';
import { fakeBin } from '@/testing/fake-bin';

test('only the agent CLIs on PATH are offered', async () => {
  await using bin = await fakeBin(['codex']);
  expect(Providers.findProviders({ PATH: bin.dir }).map((provider) => provider.id)).toEqual([
    'codex',
  ]);
});

test('a PATH with no agent CLI offers nothing', async () => {
  await using bin = await fakeBin(['git']);
  expect(Providers.findProviders({ PATH: bin.dir })).toEqual([]);
});

const claude = { id: 'claude', label: 'Claude Code', bin: 'claude' };
const codex = { id: 'codex', label: 'Codex', bin: 'codex' };

test('the --agent flag wins over the saved choice', () => {
  expect(
    Providers.chooseProvider({ installed: [claude, codex], saved: 'claude', flag: 'codex' }),
  ).toEqual({
    kind: 'chosen',
    provider: codex,
  });
});

test('a saved choice is used while its CLI is still installed', () => {
  expect(Providers.chooseProvider({ installed: [claude, codex], saved: 'codex' })).toEqual({
    kind: 'chosen',
    provider: codex,
  });
  expect(Providers.chooseProvider({ installed: [claude], saved: 'codex' })).toEqual({
    kind: 'chosen',
    provider: claude,
  });
});

test('one installed provider is used without a question, and two need one', () => {
  expect(Providers.chooseProvider({ installed: [codex] })).toEqual({
    kind: 'chosen',
    provider: codex,
  });
  expect(Providers.chooseProvider({ installed: [claude, codex] })).toEqual({
    kind: 'ask',
    options: [claude, codex],
  });
});

test('a flag that names a provider which is not installed stops, and says what is installed', () => {
  expect(Providers.chooseProvider({ installed: [claude], flag: 'codex' })).toEqual({
    kind: 'none',
    reason: 'codex is not on PATH. Installed: claude.',
  });
  expect(Providers.chooseProvider({ installed: [] })).toEqual({
    kind: 'none',
    reason:
      'No agent CLI is on PATH. Install Claude Code (claude) or Codex (codex), then run this again.',
  });
});
