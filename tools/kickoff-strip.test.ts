import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as KickoffRemovals from '@tools/kickoff-removals';
import * as KickoffStrip from '@tools/kickoff-strip';
import { inRepo } from '@tools/testing/in-repo';

const filesList = `version: 1
files: []
strip:
  remove:
    - .clutch/PLAN.md
    - factory/benchmarks/
  empty:
    - .clutch/issues/
    - .clutch/friction.jsonl
    - .changeset/
  write:
    factory/runners/spark.yaml: |
      machine: localhost
  config:
    drop:
      - fleet
      - automerge.owner
    set:
      project: '{name}'
      tickets.prefix: '{prefix}'
      pr.branchPrefix: '{name}/{prefix_lower}-'
      capabilities.metrics:
        status: waived
        reason: Later.
`;

const clutchYaml = `# How this repository adopts Clutch.
project: clutch
template:
  repo: eggdev/clutch
automerge:
  mode: on
  # The owner's approval.
  owner: eggdev
waiver: { status: waived, reason: Later. }
# Ticket ids.
tickets:
  prefix: CL
# The repositories that the digest reads.
fleet:
  - repo: eggdev/clutch
    ref: main
`;

const template = {
  'KICKOFF.md': '# Kickoff\n',
  'clutch.files.yaml': filesList,
  'clutch.yaml': clutchYaml,
  '.clutch/PLAN.md': '# Plan\n',
  '.clutch/README.md': '[The plan](./PLAN.md) orders the issues.\n',
  '.clutch/friction.jsonl': '{"what":"slow"}\n',
  '.clutch/issues/CL-001.md': '# CL-001\n',
  '.clutch/issues/CL-002.md': '# CL-002\n',
  '.changeset/README.md': '# Changesets\n',
  '.changeset/clutch-cl-001.md': "---\n'clutch': patch\n---\n",
  'factory/benchmarks/suite.yaml': 'commit: abc\n',
  'factory/models.yaml': 'models: []\n',
  'factory/runners/spark.yaml': 'machine: spark\nssh: agent-dgx\n',
  'docs/contributing/review.md':
    'Because: [CL-001](../../.clutch/issues/CL-001.md#goal) and [tracker](../../.clutch/README.md).\n',
};

test('strip removes, empties and relinks Clutch records, and a second run changes nothing', async () => {
  await inRepo(template, async (root) => {
    const first = await KickoffStrip.strip(root, 'my-shop');
    expect(first.removed).toEqual([
      '.clutch/PLAN.md',
      'factory/benchmarks/',
      '.clutch/issues/CL-001.md',
      '.clutch/issues/CL-002.md',
      '.changeset/clutch-cl-001.md',
    ]);
    expect(first.relinked).toEqual(['.clutch/README.md', 'docs/contributing/review.md']);
    expect(await readFile(path.join(root, '.clutch/README.md'), 'utf-8')).toBe(
      '[The plan](https://github.com/eggdev/clutch/blob/main/.clutch/PLAN.md) orders the issues.\n',
    );
    expect(await readdir(path.join(root, '.clutch/issues'))).toEqual(['.gitkeep']);
    expect(await readdir(path.join(root, '.changeset'))).toEqual(['README.md']);
    expect(await readFile(path.join(root, '.clutch/friction.jsonl'), 'utf-8')).toBe('');
    expect(existsSync(path.join(root, 'factory/models.yaml'))).toBe(true);
    expect(await readFile(path.join(root, 'docs/contributing/review.md'), 'utf-8')).toBe(
      'Because: [CL-001](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-001.md#goal) and [tracker](../../.clutch/README.md).\n',
    );
    expect(await readFile(path.join(root, 'clutch.yaml'), 'utf-8'))
      .toBe(`# How this repository adopts Clutch.
project: my-shop
template:
  repo: eggdev/clutch
automerge:
  mode: on
waiver: { status: waived, reason: Later. }
# Ticket ids.
tickets:
  prefix: MYSHOP
pr:
  branchPrefix: my-shop/myshop-
capabilities:
  metrics:
    status: waived
    reason: Later.
`);
    expect(first.written).toEqual(['factory/runners/spark.yaml']);
    expect(await readFile(path.join(root, 'factory/runners/spark.yaml'), 'utf-8')).toBe(
      'machine: localhost\n',
    );

    expect(await KickoffStrip.strip(root, 'my-shop')).toEqual({
      removed: [],
      emptied: [],
      written: [],
      relinked: [],
    });
  });
});

test('strip drops the primitive of a removed folder, and relinks a doc into it', async () => {
  const registry = [
    'primitives:',
    '  - id: cli',
    '    code:',
    '      - apps/cli/',
    '',
    '  # The machine-wide service.',
    '  - id: local-ci',
    '    code:',
    '      - apps/local-ci/',
    '',
  ].join('\n');
  const files = {
    ...template,
    'clutch.files.yaml': filesList.replace(
      '    - .clutch/PLAN.md',
      '    - .clutch/PLAN.md\n    - apps/local-ci/',
    ),
    'apps/cli/main.ts': 'export {};\n',
    'apps/local-ci/README.md': '# Local CI\n',
    'docs/contributing/architecture/primitives.yaml': registry,
    'docs/contributing/agent-review.md':
      'See [local-ci](../../apps/local-ci/README.md#add-a-repository).\n',
  };
  await inRepo(files, async (root) => {
    const result = await KickoffStrip.strip(root, 'shop');
    expect(result.emptied).toContain('docs/contributing/architecture/primitives.yaml local-ci');
    expect(
      await readFile(path.join(root, 'docs/contributing/architecture/primitives.yaml'), 'utf-8'),
    ).toBe('primitives:\n  - id: cli\n    code:\n      - apps/cli/\n');
    expect(await readFile(path.join(root, 'docs/contributing/agent-review.md'), 'utf-8')).toBe(
      'See [local-ci](https://github.com/eggdev/clutch/blob/main/apps/local-ci/README.md#add-a-repository).\n',
    );
    const again = await KickoffStrip.strip(root, 'shop');
    expect(again.emptied).toEqual([]);
  });
});

test('strip drops the proofs of a removed folder from LemmaScript-files.txt, and keeps the rest', async () => {
  const manifest = [
    '# Verified workflow machines.',
    'apps/cli/src/workflow/kernel.machine.ts',
    'factory/workflows/plan.machine.ts',
    'factory/workflows/review.machine.ts 120',
    '',
  ].join('\n');
  const files = {
    ...template,
    'clutch.files.yaml': filesList.replace('    - factory/benchmarks/', '    - factory/'),
    'LemmaScript-files.txt': manifest,
    'factory/workflows/plan.machine.ts': 'export {};\n',
  };
  await inRepo(files, async (root) => {
    const result = await KickoffStrip.strip(root, 'shop');
    expect(result.emptied).toContain('LemmaScript-files.txt');
    // apps/cli stays, so its kernel keeps its proof.
    expect(await readFile(path.join(root, 'LemmaScript-files.txt'), 'utf-8')).toBe(
      '# Verified workflow machines.\napps/cli/src/workflow/kernel.machine.ts\n',
    );
    const again = await KickoffStrip.strip(root, 'shop');
    expect(again.emptied).toEqual([]);
  });
});

test('the strip refuses when any remote names the template, and with no remote', async () => {
  await inRepo(template, async (root) => {
    const shop = 'https://github.com/acme/shop.git';
    for (const remote of [
      'git@github.com:eggdev/clutch.git\n',
      'https://github.com/eggdev/clutch',
      'https://github.com/EggDev/Clutch.git',
      'ssh://git@github.com/eggdev/clutch.git/',
      'ssh://git@github.com:22/eggdev/clutch.git',
      'ssh://git@ssh.github.com:443/eggdev/clutch.git',
      'https://user@GitHub.com:443/eggdev/clutch',
      'github.com:eggdev/clutch.git',
    ]) {
      expect(await KickoffStrip.refusal(root, [remote])).toContain('eggdev/clutch');
    }
    // A renamed template remote, or a fork whose upstream is the template.
    expect(await KickoffStrip.refusal(root, [shop, 'git@github.com:EGGDEV/clutch'])).toContain(
      'eggdev/clutch',
    );
    expect(await KickoffStrip.refusal(root, [])).toContain('git remote add origin');
    expect(await KickoffStrip.refusal(root, [shop])).toBeNull();
  });
});

test('the strip refuses after an install and after kickoff', async () => {
  const shop = ['https://github.com/acme/shop.git'];
  await inRepo({ ...template, '.template-install/manifest.json': '{}' }, async (root) => {
    expect(await KickoffStrip.refusal(root, shop)).toContain('installer');
  });
  const { 'KICKOFF.md': _, ...done } = template;
  await inRepo(done, async (root) => {
    expect(await KickoffStrip.refusal(root, shop)).toContain('kickoff is done');
  });
});

test('the strip changes nothing when a path is a symlink, even one inside the checkout', async () => {
  for (const link of ['.clutch/issues', '.clutch/friction.jsonl', '.clutch']) {
    const outside = await mkdtemp(path.join(tmpdir(), 'strip-outside-'));
    try {
      await writeFile(path.join(outside, 'keep.md'), 'keep\n');
      await inRepo(template, async (root) => {
        await rm(path.join(root, link), { recursive: true });
        await symlink(
          link === '.clutch/friction.jsonl' ? path.join(outside, 'keep.md') : outside,
          path.join(root, link),
        );
        await expect(KickoffStrip.strip(root, 'shop')).rejects.toThrow('symlink');
        expect(await readFile(path.join(outside, 'keep.md'), 'utf-8')).toBe('keep\n');
        expect(existsSync(path.join(root, 'factory/benchmarks/suite.yaml'))).toBe(true);
      });
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  }
});

test('the strip changes nothing when a listed path lies outside the checkout', async () => {
  await inRepo(
    {
      ...template,
      'clutch.files.yaml': filesList.replace(
        '- factory/benchmarks/',
        '- ../kickoff-strip-outside.md',
      ),
    },
    async (root) => {
      await writeFile(path.join(root, '../kickoff-strip-outside.md'), 'keep\n');
      try {
        await expect(KickoffStrip.strip(root, 'shop')).rejects.toThrow('outside the checkout');
        expect(existsSync(path.join(root, '.clutch/PLAN.md'))).toBe(true);
      } finally {
        await rm(path.join(root, '../kickoff-strip-outside.md'), { force: true });
      }
    },
  );
});

test('slug reads owner and name from https and ssh remotes', () => {
  expect(KickoffStrip.slug('https://github.com/acme/shop.git\n')).toBe('acme/shop');
  expect(KickoffStrip.slug('git@github.com:acme/shop.git')).toBe('acme/shop');
  expect(KickoffStrip.slug('ssh://git@github.com/Acme/Shop.git/')).toBe('acme/shop');
  expect(KickoffStrip.slug('ssh://git@github.com:22/acme/shop.git')).toBe('acme/shop');
  expect(KickoffStrip.slug('acme/shop')).toBe('acme/shop');
  expect(KickoffStrip.slug('git@gitlab.com:acme/shop.git')).toBe('gitlab.com/acme/shop');
});

test('the strip changes nothing without a remote name', async () => {
  await inRepo(template, async (root) => {
    await expect(KickoffStrip.strip(root)).rejects.toThrow('no remote names the project');
    expect(existsSync(path.join(root, '.clutch/PLAN.md'))).toBe(true);
  });
});

test('the project name comes from origin, and the ticket prefix from the name', () => {
  const remotes = [
    { name: 'upstream', url: 'git@github.com:acme/other.git' },
    { name: 'origin', url: 'https://github.com/example/shop.git' },
  ];
  expect(KickoffStrip.nameOf(remotes)).toBe('shop');
  expect(KickoffStrip.nameOf(remotes.slice(0, 1))).toBe('other');
  expect(KickoffStrip.nameOf([])).toBe('');
  expect(KickoffStrip.ticketPrefix('shop')).toBe('SHOP');
  expect(KickoffStrip.ticketPrefix('my-shop.app')).toBe('MYSHOPAPP');
  expect(KickoffStrip.ticketPrefix('2048-game')).toBe('GAME');
  expect(KickoffStrip.ticketPrefix('42')).toBe('T');
});

test('a commit is the starter only as the root commit of a full clone, with KICKOFF.md', async () => {
  await inRepo({ 'KICKOFF.md': '# Kickoff\n' }, async (root) => {
    const git = (...args: string[]) =>
      Bun.spawnSync(['git', '-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args])
        .stdout.toString()
        .trim();
    git('init', '--quiet');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'The template copy');
    const first = git('rev-parse', 'HEAD');
    expect(await KickoffStrip.starterAt(root, first)).toBe(true);
    // A commit with a parent that has KICKOFF.md: a product that added it back, an installed
    // project that lost its manifest, or Clutch and its forks.
    git('commit', '--quiet', '--allow-empty', '--message', 'Later');
    expect(await KickoffStrip.starterAt(root, 'HEAD')).toBe(false);
    // In a shallow clone the boundary commit has no parent either, and it proves nothing.
    const clone = `${root}-shallow`;
    git('clone', '--quiet', '--depth', '1', `file://${root}`, clone);
    expect(await KickoffStrip.starterAt(clone, 'HEAD')).toBe(false);
    await rm(clone, { recursive: true, force: true });
    // A root commit with an install manifest.
    git('checkout', '--quiet', '--orphan', 'installed');
    await Bun.write(path.join(root, '.template-install/manifest.json'), '{}');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'An install');
    expect(await KickoffStrip.starterAt(root, 'HEAD')).toBe(false);
  });
});

test('the strip changes nothing when a clutch.yaml key names a prototype', async () => {
  for (const key of ['__proto__.polluted', 'tickets.constructor', 'a.prototype.b']) {
    await inRepo(
      {
        ...template,
        'clutch.files.yaml': filesList.replace("      project: '{name}'", `      ${key}: 'x'`),
      },
      async (root) => {
        await expect(KickoffStrip.strip(root, 'shop')).rejects.toThrow('names a prototype');
        expect(existsSync(path.join(root, '.clutch/PLAN.md'))).toBe(true);
        expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
      },
    );
  }
});

test("the starter's removals are the strip's entries and the clutch.yaml lines it drops, read from the base", async () => {
  await inRepo(template, async (root) => {
    const git = (...args: string[]) =>
      Bun.spawnSync(['git', '-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args])
        .stdout.toString()
        .trim();
    const run = (args: string[]) => {
      const proc = Bun.spawnSync(['git', '-C', root, ...args]);
      return Promise.resolve(proc.exitCode === 0 ? proc.stdout.toString() : null);
    };
    git('init', '--quiet');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'The template copy');
    const removals = await KickoffRemovals.starterRemovals(run, 'HEAD');
    expect(removals).toEqual({
      paths: [
        '.clutch/PLAN.md',
        'factory/benchmarks/',
        '.clutch/issues/',
        '.clutch/friction.jsonl',
        '.changeset/',
      ],
      configLines: ['fleet:', '  - repo: eggdev/clutch', '    ref: main', '  owner: eggdev'],
    });
    expect(
      KickoffRemovals.strippedPath(
        removals ?? { paths: [], configLines: [] },
        '.clutch/issues/CL-001.md',
      ),
    ).toBe(true);
    expect(
      KickoffRemovals.strippedPath(
        removals ?? { paths: [], configLines: [] },
        '.clutch/PLAN.md.bak',
      ),
    ).toBe(false);
    // A later commit is not the starter, so the strip lets nothing through.
    await writeFile(
      path.join(root, 'clutch.files.yaml'),
      filesList.replace('remove:', 'remove:\n    - .gitleaks.toml'),
    );
    git('commit', '--quiet', '--all', '--message', 'Later');
    expect(await KickoffRemovals.starterRemovals(run, 'HEAD')).toBeNull();
  });
});

test('a benchmark archive omits its suites before strip and still gets working design links', async () => {
  await inRepo(
    {
      'KICKOFF.md': '# Kickoff\n',
      'clutch.files.yaml': filesList.replace('factory/benchmarks/', 'product-benchmarks/'),
      'clutch.yaml': clutchYaml,
      'docs/ux.md': '[Reference](../product-benchmarks/study/README.md#return)\n',
    },
    async (root) => {
      const result = await KickoffStrip.strip(root, 'shop');
      expect(result.removed).not.toContain('product-benchmarks/');
      expect(await readFile(path.join(root, 'docs/ux.md'), 'utf-8')).toBe(
        '[Reference](https://github.com/eggdev/clutch/blob/main/product-benchmarks/study/README.md#return)\n',
      );
    },
  );
});
