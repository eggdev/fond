import { expect, test } from 'bun:test';

import { testCases } from '@tools/junit';

test('JUnit decoding preserves entity escaping and counts errors while ignoring skips', () => {
  expect([
    ...testCases(`<testsuite>
    <testcase file="a&amp;b.ts" name="&quot;&apos;&lt;&gt;&amp;quot;" classname="group" time="0.2" />
    <testcase name="error"><error>failed</error></testcase>
    <testcase name="skipped"><skipped/><failure/></testcase>
  </testsuite>`),
  ]).toEqual([
    { file: 'a&b.ts', name: '"\'<>&quot;', classname: 'group', seconds: 0.2, failed: false },
    { file: '', name: 'error', classname: '', seconds: 0, failed: true },
  ]);
});
