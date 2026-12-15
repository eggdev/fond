import { expect, test } from 'bun:test';

import * as Git from '@/git';
import { loadTemplateSource } from '@/install/source';
import * as GitRepo from '@/testing/git-repo';

test('installation classifies overlapping paths, excludes project verify, and pins the release', async () => {
  await using template = await GitRepo.gitRepo({
    'clutch.files.yaml': `version: 1
files:
  - { path: tools/, rule: managed }
  - { path: docs/, rule: seed }
  - { path: docs/registry.json, rule: merge }
  - { path: mise.toml, rule: managed }
exclude:
  - tools/private.ts
`,
    'tools/check.ts': 'check',
    'tools/private.ts': 'private',
    'docs/guide.md': 'guide',
    'docs/registry.json': '{}',
    'mise.toml': '[tools]\n"github:eggdev/clutch" = { version = "latest" }\n',
  });
  await Git.gitOrThrow(template.root, 'tag', 'v2.3.4');
  const source = await loadTemplateSource(template.root, 'HEAD');
  expect([...source.managed.keys()]).toEqual(['mise.toml', 'tools/check.ts']);
  expect([...source.seed.keys()]).toEqual(['docs/guide.md']);
  expect([...source.merge.keys()]).toEqual(['docs/registry.json']);
  expect(source.managed.get('mise.toml')?.content.toString()).toContain('version = "2.3.4"');
});

test.each([
  ['version', { version: 2 }, 'version'],
  ['files', { files: null }, 'files'],
  ['entry path', { files: [{ path: 12, rule: 'seed' }] }, 'files[0].path'],
  ['entry rule', { files: [{ path: 'tools/', rule: 'overwrite' }] }, 'files[0].rule'],
  ['unsafe excluded path', { exclude: ['.git/config'] }, 'Unsafe review-tooling path'],
])('installation rejects invalid %s before loading files', async (_name, invalid, diagnostic) => {
  await using template = await GitRepo.gitRepo({
    'clutch.files.yaml': JSON.stringify({
      version: 1,
      files: [{ path: 'tools/', rule: 'managed' }],
      ...invalid,
    }),
    'tools/check.ts': 'v1\n',
  });
  await expect(loadTemplateSource(template.root, 'HEAD')).rejects.toThrow(diagnostic);
});
