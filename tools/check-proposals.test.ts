import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckProposals from '@tools/check-proposals';

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'proposals-'));
  mkdirSync(path.join(root, CheckProposals.folder), { recursive: true });
  return {
    root,
    write(file: string, content: string) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    },
    [Symbol.dispose]() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

const prototype = 'apps/web/src/proposals/approval.tsx';

/** A body in the format of the skill's record, for directions A and B. */
const validBody = [
  '## Choose',
  '',
  'Which direction: A or B?',
  '',
  'Recommended: **A**, because approvals are the main job.',
  '',
  '|          | Thesis           | Optimizes      | Gives up      |',
  '| -------- | ---------------- | -------------- | ------------- |',
  '| Today    | One long form.   |                |               |',
  '| A: Queue | A queue leads.   | Fast approval. | Less context. |',
  '| B: Split | Detail is wide.  | Context.       | Width.        |',
  '',
  '## Foundations review',
  '',
  '| Direction | Before      | After          | Why        |',
  '| --------- | ----------- | -------------- | ---------- |',
  '| A, B      | Two primary | One primary    | Hierarchy. |',
  '',
  'Rounds: 2. The last round returned no finding.',
  '',
].join('\n');

function record(fields: Record<string, string>, body = validBody) {
  const base: Record<string, string> = {
    title: 'Approval',
    status: 'proposed',
    date: '2026-11-01',
    issue: 'CL-001',
    screen: 'apps/web/src/approval.tsx',
    prototype,
    gallery: '/proposals/approval',
    directions: '[today, a, b]',
    ...fields,
  };
  const lines = Object.entries(base)
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}: ${value}`);
  return `---\n${lines.join('\n')}\n---\n\n# Approval\n\n${body}`;
}

test('a proposal with its prototype and two directions passes', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  files.write(`${CheckProposals.folder}/approval.md`, record({}));
  expect(CheckProposals.checkProposals(files.root)).toEqual([]);
});

test('a proposal needs today and two or three directions', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  files.write(`${CheckProposals.folder}/approval.md`, record({ directions: '[a, b]' }));
  files.write(`${CheckProposals.folder}/four.md`, record({ directions: '[today, a, b, c, d]' }));
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: \`directions\` lists \`today\` and 2 or 3 other directions.`,
    `${CheckProposals.folder}/four.md: \`directions\` lists \`today\` and 2 or 3 other directions.`,
  ]);
});

test('an unknown status fails', () => {
  using files = fixture();
  files.write(`${CheckProposals.folder}/approval.md`, record({ status: 'draft' }));
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: the status must be one of proposed, adopted, current, historical.`,
  ]);
});

test('a proposed record whose prototype is missing fails', () => {
  using files = fixture();
  files.write(`${CheckProposals.folder}/approval.md`, record({}));
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: the prototype ${prototype} does not exist.`,
  ]);
});

test('an adoption names one of its directions and the decision date', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  files.write(
    `${CheckProposals.folder}/approval.md`,
    record({ status: 'adopted', adopted: 'today' }),
  );
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: \`adopted\` names the direction the owner chose, from \`directions\`.`,
    `${CheckProposals.folder}/approval.md: add the \`decided\` date of the owner choice, as YYYY-MM-DD.`,
  ]);
});

test('a current record whose prototype code is still there fails', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  files.write('apps/web/src/approval.tsx', 'export {};\n');
  files.write(
    `${CheckProposals.folder}/approval.md`,
    record({ status: 'current', adopted: 'b', decided: '2026-11-02' }),
  );
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: the proposal is current, so delete its prototype ${prototype}.`,
  ]);
});

test('a historical record says why it retired', () => {
  using files = fixture();
  files.write(`${CheckProposals.folder}/approval.md`, record({ status: 'historical' }));
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/approval.md: say in \`retired\` why the design is no longer in use, or name the proposal that replaced it.`,
  ]);
});

test('the stale list names an old proposal and an adoption whose issue is done', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  files.write(`${CheckProposals.folder}/old.md`, record({ date: '2026-10-01' }));
  files.write(`${CheckProposals.folder}/new.md`, record({ date: '2026-11-01' }));
  files.write(
    `${CheckProposals.folder}/built.md`,
    record({ status: 'adopted', adopted: 'a', decided: '2026-11-02', issue: 'CL-002' }),
  );
  files.write('.clutch/issues/CL-002.md', '---\nid: CL-002\nstatus: done\n---\n');
  expect(CheckProposals.checkProposals(files.root)).toEqual([]);
  expect(CheckProposals.staleProposals(files.root, '2026-11-03')).toEqual([
    `${CheckProposals.folder}/built.md: CL-002 is done. Mark the proposal current and delete ${prototype}.`,
    `${CheckProposals.folder}/old.md: proposed 33 days ago with no choice. Ask the owner again, or retire it as historical.`,
  ]);
});

test('a project with no proposals folder has nothing to check', () => {
  using at = fixture();
  rmSync(path.join(at.root, CheckProposals.folder), { recursive: true, force: true });
  expect(CheckProposals.checkProposals(at.root)).toEqual([]);
});

test('a live record asks one question that names every direction, and recommends one', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  const write = (name: string, from: string, to: string) =>
    files.write(`${CheckProposals.folder}/${name}.md`, record({}, validBody.replace(from, to)));
  write('none', 'Which direction: A or B?', 'Pick a direction.');
  write('two', 'Which direction: A or B?', 'Which direction: A or B? Or neither?');
  write('partial', 'Which direction: A or B?', 'Is A right?');
  write(
    'unreasoned',
    'Recommended: **A**, because approvals are the main job.',
    'Recommended: **A**.',
  );
  write('unknown', 'Recommended: **A**', 'Recommended: **C**');
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/none.md: the Choose section asks one question, such as "Which direction: A, B or C?".`,
    `${CheckProposals.folder}/partial.md: the question names every direction: A, B.`,
    `${CheckProposals.folder}/two.md: the Choose section asks one question, such as "Which direction: A, B or C?".`,
    `${CheckProposals.folder}/unknown.md: recommend one direction as \`Recommended: **<A | B>**, because <reason>.\`.`,
    `${CheckProposals.folder}/unreasoned.md: recommend one direction as \`Recommended: **<A | B>**, because <reason>.\`.`,
  ]);
});

test('the directions table holds Today and each direction with its thesis, gain and cost', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  const write = (name: string, from: string, to: string) =>
    files.write(`${CheckProposals.folder}/${name}.md`, record({}, validBody.replace(from, to)));
  write(
    'columns',
    '| Thesis           | Optimizes      | Gives up      |',
    '| Bet | Gain | Cost |',
  );
  write('today', '| Today    | One long form.   |', '| Today    |                  |');
  write('missing', '| B: Split | Detail is wide.  | Context.       | Width.        |\n', '');
  write('empty', '| Context.       | Width.        |', '| Context.       |               |');
  write(
    'extra',
    '| B: Split | Detail is wide.  | Context.       | Width.        |',
    '| B: Split | Detail is wide.  | Context.       | Width.        |\n| C: Grid  | A grid.          | Density.       | Calm.         |',
  );
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/columns.md: add the directions table, with the columns Thesis, Optimizes and Gives up.`,
    `${CheckProposals.folder}/empty.md: direction B fills Thesis, Optimizes and Gives up.`,
    `${CheckProposals.folder}/extra.md: the row for C names no direction in \`directions\`.`,
    `${CheckProposals.folder}/missing.md: add a row for direction B, as \`B: <name>\`.`,
    `${CheckProposals.folder}/today.md: add a Today row whose Thesis says what is wrong with today.`,
  ]);
});

test('the foundations review holds the findings table, each row filled, and the rounds', () => {
  using files = fixture();
  files.write(prototype, 'export {};\n');
  const write = (name: string, from: string, to: string) =>
    files.write(`${CheckProposals.folder}/${name}.md`, record({}, validBody.replace(from, to)));
  write(
    'columns',
    '| Direction | Before      | After          | Why        |',
    '| Before | After | Why |',
  );
  write('unknown', '| A, B      | Two primary', '| A, D      | Two primary');
  write('empty', '| One primary    | Hierarchy. |', '| One primary    |            |');
  write('rounds', 'Rounds: 2.', 'Two rounds ran.');
  files.write(`${CheckProposals.folder}/sections.md`, record({}, '## Problem\n\nIt is slow.\n'));
  expect(CheckProposals.checkProposals(files.root)).toEqual([
    `${CheckProposals.folder}/columns.md: add the findings table, with the columns Direction, Before, After and Why.`,
    `${CheckProposals.folder}/empty.md: the finding for "A, B" fills Before, After and Why.`,
    `${CheckProposals.folder}/rounds.md: say how many review rounds ran, as \`Rounds: <n>.\`.`,
    `${CheckProposals.folder}/sections.md: add a \`## Choose\` section with the question, the recommendation and the directions table.`,
    `${CheckProposals.folder}/sections.md: add a \`## Foundations review\` section with the findings table and the rounds.`,
    `${CheckProposals.folder}/unknown.md: the finding for "A, D" names a direction that \`directions\` does not list.`,
  ]);
});

test('a current or historical record keeps whatever body it shipped with', () => {
  using files = fixture();
  files.write('apps/web/src/approval.tsx', 'export {};\n');
  files.write(
    `${CheckProposals.folder}/shipped.md`,
    record({ status: 'current', adopted: 'a', decided: '2026-11-02' }, '## Spec\n\nA queue.\n'),
  );
  files.write(
    `${CheckProposals.folder}/retired.md`,
    record({ status: 'historical', retired: 'Replaced by the queue.' }, ''),
  );
  expect(CheckProposals.checkProposals(files.root)).toEqual([]);
});
