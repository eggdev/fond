import { expect, test } from 'bun:test';

import * as BlockApiKeysCopy from '@repo/design-system/ui/block-api-keys-copy';

const at = (state: 'idle' | 'copied' | 'failed') => ({ state, generation: 1 });

test('the copy button says Copy, Copied and Copy failed by default, and names the secret', () => {
  expect(BlockApiKeysCopy.apiKeyCopyView(at('idle'), 'Copy secret')).toEqual({
    copied: false,
    failed: false,
    word: 'Copy',
    name: 'Copy secret',
    status: '',
  });
  expect(BlockApiKeysCopy.apiKeyCopyView(at('copied'), 'Copy secret')).toMatchObject({
    word: 'Copied',
    name: 'Copied: Copy secret',
    status: 'Copied',
  });
  expect(BlockApiKeysCopy.apiKeyCopyView(at('failed'), 'Copy secret')).toMatchObject({
    word: 'Copy failed',
    name: 'Copy failed: Copy secret',
    status: 'Copy failed',
  });
});

test('a block passes its own words for each state', () => {
  const labels = { copy: 'Copier', copied: 'Copié', failed: 'Échec de la copie' };
  expect(BlockApiKeysCopy.apiKeyCopyView(at('idle'), 'Copier la clé', labels).word).toBe('Copier');
  expect(BlockApiKeysCopy.apiKeyCopyView(at('copied'), 'Copier la clé', labels)).toMatchObject({
    word: 'Copié',
    name: 'Copié: Copier la clé',
    status: 'Copié',
  });
  expect(BlockApiKeysCopy.apiKeyCopyView(at('failed'), 'Copier la clé', labels).word).toBe(
    'Échec de la copie',
  );
});
