import { expect, test } from 'bun:test';
import path from 'node:path';

import * as Detect from '@/doctor/detect';
import * as Registry from '@/doctor/registry';
import type { CapabilityEntry, Rule } from '@/doctor/registry';
import { defined } from '@/testing/defined';
import * as GitRepo from '@/testing/git-repo';

const entry = (id: string, rules: Rule[], partialIf?: Rule[]): CapabilityEntry => ({
  id,
  name: id,
  category: 'Trust',
  phase: 'P0',
  level: 'core',
  effort: 'S',
  doc: `docs/contributing/capabilities/${id}.md`,
  detect: rules,
  ...(partialIf ? { partial_if: partialIf } : {}),
});

test('present, partial, missing and unknown follow the status rules, and git runs once', async () => {
  await using repo = await GitRepo.gitRepo({ 'AGENTS.md': '#\n', 'SECURITY.md': '#\n' });
  let lists = 0;
  const listFiles = (root: string) => {
    lists += 1;
    return Detect.trackedFiles(root);
  };
  const found = await Detect.detect(
    repo.root,
    [
      entry('all_pass', [{ file: 'AGENTS.md' }, { file: 'SECURITY.md' }]),
      entry('some_pass', [{ file: 'AGENTS.md' }, { file: 'nope' }]),
      entry('only_partial_if', [{ file: 'nope' }], [{ file: 'SECURITY.md' }]),
      entry('none_pass', [{ file: 'nope' }], [{ file: 'nope.too' }]),
      entry('all_unknown', [{ remote: 'branch_protection' }]),
      entry('files_pass_remote_left', [{ file: 'AGENTS.md' }, { remote: 'bot_review:x' }]),
      entry('one_fails_one_unknown', [
        { file: 'AGENTS.md' },
        { file: 'nope' },
        { remote: 'bot_review:x' },
      ]),
    ],
    { listFiles },
  );
  expect(found.map((item) => [item.id, item.status])).toEqual([
    ['all_pass', 'present'],
    ['some_pass', 'partial'],
    ['only_partial_if', 'partial'],
    ['none_pass', 'missing'],
    ['all_unknown', 'unknown'],
    ['files_pass_remote_left', 'unknown'],
    ['one_fails_one_unknown', 'partial'],
  ]);
  expect(defined(found[2]).evidence).toEqual(['SECURITY.md']);
  expect(lists).toBe(1);
});

const failingProbe = () =>
  Promise.resolve({ outcome: 'fail' as const, evidence: ['the ruleset lacks journeys'] });

test('a missing capability keeps the reason that its failed rule gives', async () => {
  await using repo = await GitRepo.gitRepo({ 'AGENTS.md': '#\n' });
  const [found] = await Detect.detect(
    repo.root,
    [entry('protected', [{ remote: 'protected_main' }])],
    {
      remote: true,
      probe: failingProbe,
    },
  );
  expect(found).toEqual({
    id: 'protected',
    status: 'missing',
    evidence: ['the ruleset lacks journeys'],
  });
});

test('detection on the template tree gives one result for each capability', async () => {
  const root = path.resolve(import.meta.dir, '../../../..');
  const registry = await Registry.loadRegistry(root);
  expect(registry.errors).toEqual([]);
  const found = await Detect.detect(root, registry.capabilities ?? []);
  expect(found.map((item) => item.id)).toEqual(
    (registry.capabilities ?? []).map((capability) => capability.id),
  );
  expect(
    found.filter((item) => !['present', 'partial', 'missing', 'unknown'].includes(item.status)),
  ).toEqual([]);
});

test('AI review detection recognizes external review workflows and blocking rules', async () => {
  const registry = await Registry.loadRegistry(path.resolve(import.meta.dir, '../../../..'));
  const entries = (registry.capabilities ?? []).filter((item) =>
    ['ai_review_bot', 'ai_review_blocking'].includes(item.id),
  );
  expect(entries).toHaveLength(2);
  await using repo = await GitRepo.gitRepo({
    '.github/workflows/review.yml':
      'on: pull_request\njobs:\n  review:\n    steps:\n      - uses: anthropics/claude-code-action@v1\n      - run: echo findings.blocking\n',
  });
  const detected = await Detect.detect(repo.root, entries);
  expect(detected.map((item) => item.status)).toEqual(['unknown', 'present']);
  await Bun.write(path.join(repo.root, '.github/workflows/review.yml'), 'on: push\n');
  const missing = await Detect.detect(repo.root, entries);
  expect(missing.every((item) => item.status !== 'present')).toBe(true);
});
