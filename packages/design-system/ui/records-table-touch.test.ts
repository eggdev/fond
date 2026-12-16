import { expect, test } from 'bun:test';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { recordsTable } from '@repo/design-system/ui/native/styles/records-table';

test('the native Actions button of RecordsTable has a 44pt face in each palette', () => {
  for (const palette of [NativeTokens.nativeTokens.light, NativeTokens.nativeTokens.dark]) {
    expect(recordsTable(palette).action.view.minHeight).toBe(44);
  }
});
