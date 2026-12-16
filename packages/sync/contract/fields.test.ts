import { expect, test } from 'bun:test';

import * as Fields from '@repo/sync/contract/fields';

test('Effect field schemas retain stored-value boundaries and report invalid fields in declaration order', () => {
  const fields = {
    count: 'integer',
    data: 'json',
    detail: Fields.shape({ required: 'string', data: 'json', nullable: Fields.optional('string') }),
    label: Fields.text({ min: 2, max: 4 }),
  } as const;
  const valid = {
    count: Number.MAX_SAFE_INTEGER + 1,
    detail: { required: 'yes', extra: true },
    label: '😀',
    extra: 'ignored',
  };
  expect(Fields.matches(fields, valid)).toBe(true);
  expect(Fields.matches(fields, { ...valid, data: undefined })).toBe(true);
  expect(Fields.matches(fields, { ...valid, detail: { required: 'yes', nullable: null } })).toBe(
    true,
  );
  expect(Fields.matches(fields, { ...valid, detail: {} })).toBe(false);
  expect(Fields.unfitting(fields, { ...valid, count: Infinity, label: 'x' })).toEqual([
    'count',
    'label',
  ]);
  expect(Fields.unfitting(fields, null)).toEqual(Object.keys(fields));
  expect(
    Fields.matches({ object: 'object', array: 'array' }, { object: new Date(), array: [] }),
  ).toBe(true);
  expect(Fields.matches({ value: Fields.shape({}) }, { value: [] })).toBe(false);
  expect(Fields.matches({ label: Fields.text({ min: 2.5, max: 4 }) }, { label: 'ab' })).toBe(false);
  expect(Fields.matches({ label: Fields.text({ min: 2.5, max: 4 }) }, { label: 'abc' })).toBe(true);
  expect(Fields.matches({ label: Fields.text({ max: -1 }) }, { label: '' })).toBe(false);
});

test('Effect schemas preserve sparse lists and inherited fields without accepting arrays as shapes', () => {
  const sparse: unknown[] = [];
  sparse.length = 3;
  expect(Fields.matches({ values: Fields.list('string') }, { values: sparse })).toBe(true);
  expect(
    Fields.matches(
      { value: Fields.shape({ label: 'string' }) },
      {
        value: Object.create({ label: 'inherited' }),
      },
    ),
  ).toBe(true);
  expect(Fields.matches({ value: Fields.shape({}) }, { value: new Date() })).toBe(true);
  expect(
    Fields.matches(
      { value: Fields.shape({ label: 'string' }) },
      {
        value: Object.assign([], { label: 'array' }),
      },
    ),
  ).toBe(false);
});
