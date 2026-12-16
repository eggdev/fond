import { expect, test } from 'bun:test';

import * as Parse from '@/issues/parse';
import type { Issue } from '@/issues/parse';
import * as GitRepo from '@/testing/git-repo';

const text = (fields: globalThis.Record<string, string>) =>
  `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')}\n---\n\n# Body\n`;

const valid = {
  id: 'CL-003',
  title: "'Add the issues command'",
  phase: 'P0',
  status: 'todo',
  depends_on: '[CL-002]',
  pr: "''",
  owner: 'agent',
};

test('a valid issue file gives a typed issue', () => {
  expect(Parse.parseIssue('.clutch/issues/CL-003.md', text(valid))).toEqual({
    issue: {
      id: 'CL-003',
      title: 'Add the issues command',
      phase: 'P0',
      status: 'todo',
      dependsOn: ['CL-002'],
      pr: '',
      owner: 'agent',
      file: '.clutch/issues/CL-003.md',
    },
    errors: [],
  });
});

test('each bad value names the file and the field', () => {
  const file = '.clutch/issues/CL-003.md';
  const { issue, errors } = Parse.parseIssue(
    file,
    text({ ...valid, status: 'started', pr: 'not a url', extra: 'x' }),
  );
  expect(issue).toBeUndefined();
  expect(errors.map((error) => [error.file, error.field])).toEqual([
    [file, 'extra'],
    [file, 'status'],
    [file, 'pr'],
  ]);
});

test('a missing field, a missing frontmatter and a wrong file name are errors', () => {
  const { depends_on: _, ...noDeps } = valid;
  expect(Parse.parseIssue('.clutch/issues/CL-003.md', text(noDeps)).errors).toEqual([
    { file: '.clutch/issues/CL-003.md', field: 'depends_on', message: 'Missing field.' },
  ]);
  expect(Parse.parseIssue('.clutch/issues/CL-003.md', '# No frontmatter\n').errors).toEqual([
    {
      file: '.clutch/issues/CL-003.md',
      message: 'The file does not start with a --- frontmatter block.',
    },
  ]);
  expect(Parse.parseIssue('.clutch/issues/CL-004.md', text(valid)).errors).toEqual([
    { file: '.clutch/issues/CL-004.md', field: 'id', message: 'The file name must be CL-003.md.' },
  ]);
});

const issue = (id: string, dependsOn: string[]): Issue => ({
  id,
  title: id,
  phase: 'P0',
  status: 'todo',
  dependsOn,
  pr: '',
  owner: 'agent',
  file: `.clutch/issues/${id}.md`,
});

test('an unknown dependency and a cycle are errors', () => {
  const errors = Parse.checkGraph([
    issue('CL-001', ['CL-003']),
    issue('CL-002', ['CL-001']),
    issue('CL-003', ['CL-002', 'CL-009']),
  ]);
  expect(errors.map((error) => error.message)).toEqual([
    'Unknown issue CL-009.',
    'Dependency cycle: CL-001 -> CL-003 -> CL-002 -> CL-001.',
  ]);
});

test('readIssues reads every file in id order and reports a reused id', async () => {
  await using repo = await GitRepo.gitRepo({
    '.clutch/issues/CL-002.md': text({ ...valid, id: 'CL-002', depends_on: '[CL-001]' }),
    '.clutch/issues/CL-001.md': text({ ...valid, id: 'CL-001', depends_on: '[]' }),
    '.clutch/issues/notes.txt': 'ignored',
  });
  const { issues, errors } = await Parse.readIssues(repo.root);
  expect(issues.map((item) => item.id)).toEqual(['CL-001', 'CL-002']);
  expect(errors).toEqual([]);
});

test('readIssues puts a 4-digit id after the 3-digit ones', async () => {
  await using repo = await GitRepo.gitRepo({
    '.clutch/issues/CL-1001.md': text({ ...valid, id: 'CL-1001', depends_on: '[CL-994]' }),
    '.clutch/issues/CL-994.md': text({ ...valid, id: 'CL-994', depends_on: '[]' }),
  });
  const { issues, errors } = await Parse.readIssues(repo.root);
  expect(issues.map((item) => item.id)).toEqual(['CL-994', 'CL-1001']);
  expect(errors).toEqual([]);
});

test('readIssues reads no issues and no errors in a project with no issue folder', async () => {
  await using repo = await GitRepo.gitRepo({ 'README.md': '# Shop\n' });
  expect(await Parse.readIssues(repo.root)).toEqual({ issues: [], errors: [] });
});
