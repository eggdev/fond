import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as GuidanceStructure from '@tools/guidance-structure';
import { inRepo } from '@tools/testing/in-repo';

const root = path.resolve(import.meta.dir, '..');
const repoFile = (file: string) => readFileSync(path.join(root, file), 'utf-8');

const productLines = [
  '- Read [project intent](./docs/contributing/project-intent.md) and the [UX thesis](./docs/design/ux.md).',
  '- Follow [DESIGN.md](./DESIGN.md). See [the product bar](./docs/principles/product-bar.md).',
  '- Start from the [Add a feature](./docs/contributing/index.md#add-a-feature) recipe.',
];
const processLines = ['- `validate` and the merge gate lock the process.', '- Log friction.'];
const agents = (...lines: string[]) => `# Agent instructions\n\n${lines.join('\n')}\n`;

const ux = (sections: string[], extra = '') =>
  `# UX thesis\n\n${sections.map((name) => `## ${name}\n\nText.\n`).join('\n')}${extra}`;

test("this repository's guidance passes", () => {
  expect(GuidanceStructure.guidanceProblems(root)).toEqual([]);
  expect(GuidanceStructure.agentsProblems(repoFile('AGENTS.md'))).toEqual([]);
});

test('AGENTS.md passes with each link and the product links first', () => {
  expect(GuidanceStructure.agentsProblems(agents(...productLines, ...processLines))).toEqual([]);
  // A process line may come before the recipe, which is no product link.
  expect(
    GuidanceStructure.agentsProblems(
      agents(productLines[0] ?? '', productLines[1] ?? '', ...processLines, productLines[2] ?? ''),
    ),
  ).toEqual([]);
});

test('AGENTS.md fails when it is missing or lacks a link', () => {
  expect(GuidanceStructure.agentsProblems()).toEqual([
    'AGENTS.md: missing. Add the short index that each agent reads first, from the template.',
  ]);
  expect(
    GuidanceStructure.agentsProblems(agents(productLines[1] ?? '', productLines[2] ?? '')),
  ).toEqual([
    'AGENTS.md: no link to project intent (docs/contributing/project-intent.md). Link it, so each agent finds it before a change.',
    'AGENTS.md: no link to the UX thesis (docs/design/ux.md). Link it, so each agent finds it before a change.',
  ]);
});

test('AGENTS.md fails when a product link comes after a process line', () => {
  expect(
    GuidanceStructure.agentsProblems(
      agents(productLines[0] ?? '', ...processLines, productLines[1] ?? '', productLines[2] ?? ''),
    ),
  ).toEqual([
    'AGENTS.md: the link to DESIGN.md comes after the process line 4. Move it above, so an agent reads the product before the process.',
    'AGENTS.md: the link to the product bar comes after the process line 4. Move it above, so an agent reads the product before the process.',
  ]);
  // A link to a skill or the tracker is a process line too.
  const skill = '- Ship with the [deliver skill](./.agents/skills/deliver/SKILL.md).';
  expect(GuidanceStructure.agentsProblems(agents(skill, ...productLines))).toHaveLength(4);
});

test('the UX thesis passes with each section in order, and its slots wait only while kickoff runs', () => {
  expect(GuidanceStructure.uxProblems(ux(GuidanceStructure.uxSections), false)).toEqual([]);
  // The template's heading "Done for a visible change" matches "Done".
  expect(GuidanceStructure.uxProblems(repoFile('docs/design/ux.md'), true)).toEqual([]);
  const slotted = ux(GuidanceStructure.uxSections, '\n<!-- kickoff: The reference product. -->\n');
  expect(GuidanceStructure.uxProblems(slotted, true)).toEqual([]);
  expect(GuidanceStructure.uxProblems(slotted, false)).toEqual([
    "docs/design/ux.md:27: a kickoff slot after kickoff. Write the product's own content, because each visible change is built against this page.",
  ]);
  // A deferred slot is still a slot in the UX thesis.
  const deferred = ux(
    GuidanceStructure.uxSections,
    '\n<!-- kickoff: deferred to CL-123: The voice. -->\n',
  );
  expect(GuidanceStructure.uxProblems(deferred, false)).toHaveLength(1);
});

test('the UX thesis fails when it is missing, lacks a section or has them out of order', () => {
  expect(GuidanceStructure.uxProblems(undefined, false)).toEqual([
    'docs/design/ux.md: missing. Add the UX thesis from the template, so each visible change has its reference product, screens, states and copy.',
  ]);
  expect(
    GuidanceStructure.uxProblems(
      ux(GuidanceStructure.uxSections.filter((name) => name !== 'Honest states')),
      false,
    ),
  ).toEqual([
    'docs/design/ux.md: no "## Honest states" section. Add it back, so each visible change is built against it.',
  ]);
  const swapped = ['Screens', 'Reference product', ...GuidanceStructure.uxSections.slice(2)];
  expect(GuidanceStructure.uxProblems(ux(swapped), false)).toEqual([
    'docs/design/ux.md: put the sections in this order: Reference product, Screens, Honest states, What users never see, Voice and copy, Done.',
  ]);
});

test('the product bar must exist and have a row in the principles index', async () => {
  const row = '| [Hold the product bar](./product-bar.md) | Adding a screen | Review only |\n';
  expect(
    await inRepo(
      {
        'docs/principles/product-bar.md': '# Hold the product bar\n',
        'docs/principles/index.md': row,
      },
      GuidanceStructure.productBarProblems,
    ),
  ).toEqual([]);
  expect(
    await inRepo({ 'docs/principles/index.md': row }, GuidanceStructure.productBarProblems),
  ).toEqual([
    'docs/principles/product-bar.md: missing. Restore the principle, because the UX thesis and the review rubric cite it.',
  ]);
  expect(
    await inRepo(
      {
        'docs/principles/product-bar.md': '# Hold the product bar\n',
        'docs/principles/index.md': '# Principles\n',
      },
      GuidanceStructure.productBarProblems,
    ),
  ).toEqual([
    'docs/principles/index.md: no row for ./product-bar.md. Add it, so an agent finds the principle.',
  ]);
});

test('a repository with no guidance gets one problem for each page, and KICKOFF.md holds the slots back', async () => {
  expect(
    await inRepo({ 'README.md': '# Shop\n' }, GuidanceStructure.guidanceProblems),
  ).toHaveLength(3);
  const files = {
    'AGENTS.md': agents(...productLines, ...processLines),
    'docs/design/ux.md': ux(GuidanceStructure.uxSections, '<!-- kickoff: The voice. -->\n'),
    'docs/principles/product-bar.md': '# Hold the product bar\n',
    'docs/principles/index.md': '[bar](./product-bar.md)\n',
  };
  expect(
    await inRepo({ ...files, 'KICKOFF.md': '# Kickoff\n' }, GuidanceStructure.guidanceProblems),
  ).toEqual([]);
  expect(await inRepo(files, GuidanceStructure.guidanceProblems)).toHaveLength(1);
});
