import { expect, test } from 'bun:test';
import { rm, symlink } from 'node:fs/promises';
import path from 'node:path';

import * as CheckDecisions from '@tools/check-decisions';
import * as CheckDocsFileRefs from '@tools/check-docs-file-refs';
import * as CheckDocsTemporal from '@tools/check-docs-temporal';
import * as CheckKickoffSlots from '@tools/check-kickoff-slots';
import * as CheckUserDocs from '@tools/check-user-docs';
import { inRepo } from '@tools/testing/in-repo';

/** A short decision record with the given status line. */
const decision = (status: string) =>
  `# A decision\n\n- **Status:** ${status}\n- **Date:** 2026-10-16\n\n## Consequences\n\n**Revisit if:** usage doubles.\n`;

/** A user doc with the given id and any extra frontmatter. */
const userDoc = (id: string, extra = '') =>
  `---\nid: ${id}\ntitle: Connect\nsummary: Load this when a user connects.\ntype: integration\n${extra}---\n\n# Connect\n`;

test('file refs reject a link or a root code path to a missing file, and skip fenced examples', async () => {
  expect(
    await inRepo(
      {
        'AGENTS.md':
          '[intent](./docs/intent.md) and `docs/gone.md`\n\n```\n[x](./docs/fenced.md)\n```\n',
        'docs/intent.md': '[back](../AGENTS.md) and `tools/proposed/new.ts`\n',
      },
      CheckDocsFileRefs.checkDocsFileRefs,
    ),
  ).toEqual(['AGENTS.md:1: `docs/gone.md` does not exist.']);
});

test('file refs check directories named by relative Markdown links', async () => {
  expect(
    await inRepo(
      {
        'docs/guide/page.md': [
          '[fixture](fixtures/) [parent](../) [root](../../)',
          '[versioned](./fixtures.v1/#example) [plain](./unchanged)',
          '[missing](./missing/?docs=1#example) [file](plain.md/)',
          '[external](//example.invalid/dir/) [external](https://example.invalid/dir/)',
          '[outside](../../../elsewhere/) [anchor](#directory/) [query](?q=/)',
          '![image](./absent/)',
          '`[example](./missing/)`',
          '~~~markdown',
          '[example](./missing/)',
          '~~~',
        ].join('\n'),
        'docs/guide/fixtures/example.txt': '',
        'docs/guide/fixtures.v1/example.txt': '',
        'docs/guide/plain.md': '# An actual file',
      },
      CheckDocsFileRefs.checkDocsFileRefs,
    ),
  ).toEqual([
    'docs/guide/page.md:3: `docs/guide/missing` does not exist.',
    'docs/guide/page.md:3: `docs/guide/plain.md` is not a directory.',
  ]);
});

test('directory links do not follow a symlink outside the checkout', async () => {
  await inRepo({ 'outside/fixture.txt': '' }, async (elsewhere) => {
    const errors = await inRepo(
      {
        'docs/page.md': '[external](./external/missing/)\n[internal](./internal/missing/)\n',
        'docs/fixtures/fixture.txt': '',
      },
      async (root) => {
        await symlink(path.join(elsewhere, 'outside'), path.join(root, 'docs/external'), 'dir');
        await symlink('fixtures', path.join(root, 'docs/internal'), 'dir');
        return CheckDocsFileRefs.checkDocsFileRefs(root);
      },
    );
    expect(errors).toEqual(['docs/page.md:2: `docs/internal/missing` does not exist.']);
  });
});

test('docs checks see new guidance, not ignored scratch files or staged deletions', async () => {
  const errors = await inRepo(
    {
      '.gitignore': 'scratch/\n',
      'scratch/job/AGENTS.md': '[scratch](./missing.md)\n',
      'docs/deleted.md': '[deleted](./missing.md)\n',
      'docs/new.md': '[new](./missing.md)\n',
      '.agents/skills/example/SKILL.md': '[skill](./missing.md)\n',
      'AGENTS.md': '[root](./missing.md)\n',
    },
    async (root) => {
      const git = (args: string[]) => Bun.spawnSync(['git', ...args], { cwd: root }).exitCode;
      expect(git(['init', '--quiet'])).toBe(0);
      expect(git(['add', '--', 'docs/deleted.md'])).toBe(0);
      await rm(path.join(root, 'docs/deleted.md'));
      return CheckDocsFileRefs.checkDocsFileRefs(root);
    },
  );
  expect(errors).toEqual([
    '.agents/skills/example/SKILL.md:1: `.agents/skills/example/missing.md` does not exist.',
    'AGENTS.md:1: `missing.md` does not exist.',
    'docs/new.md:1: `docs/missing.md` does not exist.',
  ]);
});

test('temporal language flags changelog phrases, and skips decision records and inline code', () => {
  expect(
    CheckDocsTemporal.findPhrases(
      'docs/a.md',
      'The Worker now uses D1.\nThe `no longer` phrase.\n',
    ).map((m) => m.label),
  ).toEqual(['now plus a verb']);
  expect(
    CheckDocsTemporal.findPhrases('docs/contributing/decisions/0001-x.md', 'We no longer poll.'),
  ).toEqual([]);
});

test('decisions reject a duplicate number and a record the index does not list once', async () => {
  const errors = await inRepo(
    {
      'docs/contributing/decisions/index.md':
        '## Steering list\n\n- [0001](./0001-push-not-poll.md)\n- [0001](./0001-push-not-poll.md)\n- [0000](./0000-template.md)\n\n## Historical\n',
      'docs/contributing/decisions/0000-template.md': '',
      'docs/contributing/decisions/0001-push-not-poll.md': decision('accepted'),
      'docs/contributing/decisions/0001-no-barrels.md': decision('accepted'),
    },
    CheckDecisions.checkDecisions,
  );
  expect(errors).toEqual([
    'docs/contributing/decisions/0001-push-not-poll.md: 0001 is also used by 0001-no-barrels.md. Renumber the later record.',
    'docs/contributing/decisions/index.md: lists 0001-no-barrels.md 0 times. List each record once.',
    'docs/contributing/decisions/index.md: lists 0001-push-not-poll.md 2 times. List each record once.',
  ]);
});

test('a project with no decisions folder has nothing to check', async () => {
  expect(await inRepo({ 'README.md': '# Shop\n' }, CheckDecisions.checkDecisions)).toEqual([]);
});

test('decisions need a known status that names a later record, a revisit-if, the word limit, and the right index section', async () => {
  const errors = await inRepo(
    {
      'docs/contributing/decisions/index.md': [
        '## Steering list',
        '- [0001](./0001-poll.md)',
        '- [0003](./0003-push.md)',
        '- [0004](./0004-long.md)',
        '- [0005](./0005-unknown.md)',
        '## Historical',
        '- [0002](./0002-cache.md)',
      ].join('\n'),
      'docs/contributing/decisions/0001-poll.md': decision('superseded by [0003](./0003-push.md)'),
      'docs/contributing/decisions/0002-cache.md': decision(
        'amended by [0003](./0003-push.md), [0001](./0001-poll.md)',
      ),
      'docs/contributing/decisions/0003-push.md': decision('accepted').replace(
        /\*\*Revisit if:\*\*.*/u,
        '',
      ),
      'docs/contributing/decisions/0004-long.md': decision('accepted') + ' word'.repeat(500),
      'docs/contributing/decisions/0005-unknown.md': decision('amended in place'),
    },
    CheckDecisions.checkDecisions,
  );
  expect(errors).toEqual([
    'docs/contributing/decisions/0002-cache.md: the status links 0001-poll.md. It must name a later record.',
    'docs/contributing/decisions/0003-push.md: add a "**Revisit if:**" line with the condition that reopens the decision.',
    'docs/contributing/decisions/0004-long.md: 515 words, limit 500. Split it into two decisions, or move the design to an architecture page.',
    'docs/contributing/decisions/0005-unknown.md: the status must be "accepted", "superseded by [NNNN](./NNNN-slug.md)" or "amended by [NNNN](./NNNN-slug.md)".',
    'docs/contributing/decisions/index.md: 0001-poll.md is superseded. List it under "Historical".',
    'docs/contributing/decisions/index.md: 0002-cache.md is in force. List it under "Steering list".',
  ]);
});

test('kickoff slots are pending while KICKOFF.md exists, and inline code that names a slot is not a slot', async () => {
  const docs = {
    'docs/contributing/project-intent.md': '# Intent\n\n<!-- kickoff: who are the users -->\n',
    'AGENTS.md': 'Kickoff writes `<!-- kickoff: … -->` slots.\n',
  };
  expect(await inRepo({ ...docs, 'KICKOFF.md': '' }, CheckKickoffSlots.checkKickoffSlots)).toEqual({
    pending: true,
    slots: [
      {
        file: 'docs/contributing/project-intent.md',
        line: 3,
        text: 'who are the users',
      },
    ],
  });
  const done = await inRepo(docs, CheckKickoffSlots.checkKickoffSlots);
  expect(done.pending).toBe(false);
});

test('user docs reject missing frontmatter, bad fields, a wrong id and a duplicate id, and skip README.md', async () => {
  expect(
    await inRepo(
      {
        'docs/users/README.md': '# User docs\n',
        'docs/users/connect-calendar.md': userDoc('connect_calendar'),
        'docs/users/copy.md': userDoc('connect_calendar'),
        'docs/users/bare.md': '# Bare\n',
        'docs/users/odd.md': userDoc('odd', 'audience: people\nowner: me\n').replace(
          'integration',
          'guide',
        ),
      },
      CheckUserDocs.checkUserDocs,
    ),
  ).toEqual([
    'docs/users/bare.md: the page has no frontmatter.',
    'docs/users/copy.md: `id` is `connect_calendar`. The file name gives `copy`.',
    'docs/users/copy.md: `id: connect_calendar` is also used by docs/users/connect-calendar.md.',
    'docs/users/odd.md: `owner` is not a frontmatter field.',
    'docs/users/odd.md: `type: guide` is not one of intro, getting-started, concept, playbook, integration, reference.',
    'docs/users/odd.md: `audience` can only be `agents`.',
  ]);
});
