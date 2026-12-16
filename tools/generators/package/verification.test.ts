import { expect, test } from 'bun:test';

import { readJson } from '@nx/devkit';
import * as PackageGenerator from '@tools/generators/package/generator.ts';
import * as Workspace from '@tools/generators/testing/workspace';
import * as Journeys from '@tools/journeys/journeys';

const file = Journeys.verificationFile;
const web = { platform: 'web', paths: ['apps/web/**', 'apps/api/**', 'packages/sync/**'] };
const native = { platform: 'native', paths: ['apps/api/**', 'apps/native/**'] };

test('contract and repo packages join each existing app and API verification flow once', async () => {
  const tree = await Workspace.workspace();
  const focused = {
    launch: { platform: 'web', paths: ['apps/web/**'] },
    feature: { platform: 'native', paths: ['features/contract-fixture/**'] },
    health: { platform: 'api', paths: ['apps/api/**'] },
    old: { role: 'legacy check' },
  };
  const config = {
    name: 'Coast',
    flows: {
      signIn: web,
      signUp: { ...web, paths: [...web.paths, 'packages/contract-fixture/**'] },
      dispatch: native,
      ...focused,
    },
  };
  tree.write(file, JSON.stringify(config));
  PackageGenerator.addPackage(tree, { name: 'contract-fixture', sections: 'contract' });
  PackageGenerator.addPackage(tree, {
    name: 'repo-fixture',
    sections: 'contract,runtime,repo',
    record: 'work-order',
    group: 'org',
  });
  for (const app of ['web', 'native', 'api']) {
    expect(readJson(tree, `apps/${app}/package.json`).dependencies).toMatchObject({
      '@repo/contract-fixture': 'workspace:*',
      '@repo/repo-fixture': 'workspace:*',
    });
  }
  const added = ['packages/contract-fixture/**', 'packages/repo-fixture/**'];
  const covered = { ...web, paths: [...web.paths, ...added] };
  expect(readJson(tree, file)).toEqual({
    name: config.name,
    flows: {
      signIn: covered,
      signUp: covered,
      dispatch: { ...native, paths: [...native.paths, ...added] },
      ...focused,
    },
  });
});

test('an existing project can name its own client app or omit the verification map', async () => {
  const tree = await Workspace.workspace();
  tree.write('apps/console/package.json', JSON.stringify({ dependencies: { react: '19' } }));
  const consoleWeb = { platform: 'web', paths: ['apps/console/**', 'apps/api/**'] };
  const unrelated = { platform: 'native', paths: consoleWeb.paths };
  tree.write(file, JSON.stringify({ flows: { consoleWeb, unrelated } }));
  PackageGenerator.addPackage(tree, { name: 'contract-fixture', sections: 'contract' });
  expect(readJson(tree, file)).toEqual({
    flows: {
      consoleWeb: { ...consoleWeb, paths: [...consoleWeb.paths, 'packages/contract-fixture/**'] },
      unrelated,
    },
  });
  tree.delete(file);
  PackageGenerator.addPackage(tree, { name: 'repo-fixture', sections: 'contract' });
  expect(tree.exists(file)).toBe(false);
});

test('types alone do not add an app dependency or rewrite verification', async () => {
  const tree = await Workspace.workspace();
  const before = JSON.stringify({ flows: { web, native } });
  tree.write(file, before);
  PackageGenerator.addPackage(tree, { name: 'contract-fixture', sections: 'types' });
  expect(tree.read(file, 'utf-8')).toBe(before);
  expect(readJson(tree, 'apps/api/package.json').dependencies).not.toHaveProperty(
    '@repo/contract-fixture',
  );
});
