import { expect, test } from 'bun:test';

import * as UpsertRecapBlock from '@tools/recap/upsert-recap-block';

const block = (text: string) =>
  `${UpsertRecapBlock.startMarker}\n${text}\n${UpsertRecapBlock.endMarker}`;

test('the block replaces only the text between the markers', () => {
  const body = `## Intent\n\nShip it.\n\n${block('old recap')}\n\n## Verification\n\nGreen.\n`;
  expect(UpsertRecapBlock.mergeRecapBlock(body, `${block('new recap')}\n`)).toBe(
    `## Intent\n\nShip it.\n\n${block('new recap')}\n\n## Verification\n\nGreen.\n`,
  );
});

test('a body with no markers gets the block at the end', () => {
  expect(UpsertRecapBlock.mergeRecapBlock('## Intent\n\nShip it.\n\n', block('recap'))).toBe(
    `## Intent\n\nShip it.\n\n${block('recap')}\n`,
  );
  expect(UpsertRecapBlock.mergeRecapBlock('', block('recap'))).toBe(`${block('recap')}\n`);
});

test('a block without both markers is rejected', () => {
  expect(() => UpsertRecapBlock.mergeRecapBlock('body', 'recap')).toThrow('must start with');
  expect(() =>
    UpsertRecapBlock.mergeRecapBlock('body', `${UpsertRecapBlock.startMarker}\nrecap`),
  ).toThrow('must start with');
  expect(() => UpsertRecapBlock.mergeRecapBlock('body', block(block('nested')))).toThrow(
    'no other marker',
  );
});

test('a body with broken markers is left alone and the error names the fix', () => {
  for (const body of [
    `${UpsertRecapBlock.startMarker}\nhalf`,
    `${UpsertRecapBlock.endMarker}\n${UpsertRecapBlock.startMarker}`,
    `${block('one')}\n${block('two')}`,
  ]) {
    expect(() => UpsertRecapBlock.mergeRecapBlock(body, block('recap'))).toThrow('Fix the markers');
  }
});
