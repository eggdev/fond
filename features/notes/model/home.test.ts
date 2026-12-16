import { expect, test } from 'bun:test';

import * as ModelHome from '@features/notes/model/home';
import * as Access from '@repo/access/contract/access';

test('route space resolution preserves explicit spaces and defaults missing or empty ones', () => {
  expect(ModelHome.notesSpaceId()).toBe(Access.generalSpaceId);
  expect(ModelHome.notesSpaceId('')).toBe(Access.generalSpaceId);
  expect(ModelHome.notesSpaceId('design & planning/?')).toBe('design & planning/?');
});
