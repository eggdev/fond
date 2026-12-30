import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as Journeys from '@tools/journeys/journeys';

test('the core outcomes match the outcomes and failure states of the catalog', () => {
  const text = readFileSync(
    path.join(import.meta.dir, '../../docs/contributing/journeys/core.md'),
    'utf-8',
  );
  const named: Record<string, ReadonlyArray<string>> = {};
  for (const section of text.split('\n## ')) {
    const name = /^[^\n]*\(`([a-z-]+)`\)/u.exec(section)?.[1];
    if (name === undefined) {
      continue;
    }
    const bullets = [...section.matchAll(/\n- (?:Outcomes|Failure states):([\s\S]*?)(?=\n- |$)/gu)];
    named[name] = bullets.flatMap((bullet) =>
      [...(bullet[1] ?? '').matchAll(/`([a-z][a-z0-9-]+)`/gu)].map((match) => match[1] ?? ''),
    );
  }
  expect(named).toEqual(Journeys.coreOutcomes);
  const states: Record<string, ReadonlyArray<string>> = {};
  for (const section of text.split('\n## ')) {
    const name = /^[^\n]*\(`([a-z-]+)`\)/u.exec(section)?.[1];
    const bullet = /\n- Failure states:([\s\S]*?)(?=\n- |$)/u.exec(section)?.[1];
    if (name !== undefined && bullet !== undefined) {
      states[name] = [...bullet.matchAll(/`([a-z][a-z0-9-]+)`/gu)].map((match) => match[1] ?? '');
    }
  }
  expect(states).toEqual(Journeys.coreFailureStates);
});

test('both CI shards together run every web spec exactly once in independent checkouts', () => {
  const web = ['c', 'b', 'a'].map((id) => ({
    id,
    feature: 'example',
    file: `${id}.journey.ts`,
    platform: 'web' as const,
  }));
  expect(Journeys.webShard(web)).toEqual(web);
  expect(Journeys.webShard(web, '1').map((item) => item.id)).toEqual(['a', 'c']);
  expect(Journeys.webShard(web.toReversed(), '2').map((item) => item.id)).toEqual(['b']);
  expect(() => Journeys.webShard(web, '3')).toThrow('JOURNEY_SHARD');
});
