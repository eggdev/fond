import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import * as CheckKickoffSlots from '@tools/check-kickoff-slots';

/**
 * The shape of the product-first guidance, which check-structure holds:
 *
 * - AGENTS.md stays a product-first index. It links project intent, the UX
 *   thesis, DESIGN.md, the product bar and the Add a feature recipe, and its
 *   product links come before its process lines. check-file-size holds its
 *   line budget.
 * - docs/design/ux.md keeps each section that a visible change is built
 *   against, in order. Its kickoff slots wait for kickoff only while
 *   KICKOFF.md exists.
 * - docs/principles/product-bar.md exists, and the principles index lists it.
 *
 * See docs/principles/lean-agent-context.md and docs/principles/product-bar.md.
 */

/** The pages that AGENTS.md links, by their path from the root. `product` ones come before any process line. */
const agentsLinks = [
  { target: 'docs/contributing/project-intent.md', name: 'project intent', product: true },
  { target: 'docs/design/ux.md', name: 'the UX thesis', product: true },
  { target: 'DESIGN.md', name: 'DESIGN.md', product: true },
  { target: 'docs/principles/product-bar.md', name: 'the product bar', product: true },
  {
    target: 'docs/contributing/index.md#add-a-feature',
    name: 'the Add a feature recipe',
    product: false,
  },
];

/** A line about how work ships rather than what the product is: validate, gates, skills, the tracker, friction. */
const processLine = /\bvalidate\b|merge gate|\.agents\/skills\/|\.clutch\/|\bfriction\b/iu;

/** The sections of the UX thesis, in order. A heading matches when it starts with the name. */
export const uxSections = [
  'Reference product',
  'Screens',
  'Honest states',
  'What users never see',
  'Voice and copy',
  'Done',
];

const uxFile = 'docs/design/ux.md';
const productBar = 'docs/principles/product-bar.md';
const principlesIndex = 'docs/principles/index.md';

const read = (root: string, file: string) =>
  existsSync(path.join(root, file)) ? readFileSync(path.join(root, file), 'utf-8') : undefined;

/** The link targets of a Markdown line, from the root, without a leading `./`. */
const targetsOf = (line: string) =>
  [...line.matchAll(/\]\(([^)\s]+)\)/gu)].map((match) => (match[1] ?? '').replace(/^\.\//u, ''));

/** Why AGENTS.md is no product-first index, one problem per line. */
export function agentsProblems(text?: string): string[] {
  if (text === undefined) {
    return [
      'AGENTS.md: missing. Add the short index that each agent reads first, from the template.',
    ];
  }
  const lines = text.split('\n');
  const problems: string[] = [];
  const firstProcess = lines.findIndex((line) => processLine.test(line));
  for (const link of agentsLinks) {
    const at = lines.findIndex((line) => targetsOf(line).includes(link.target));
    if (at === -1) {
      problems.push(
        `AGENTS.md: no link to ${link.name} (${link.target}). Link it, so each agent finds it before a change.`,
      );
    } else if (link.product && firstProcess !== -1 && at > firstProcess) {
      problems.push(
        `AGENTS.md: the link to ${link.name} comes after the process line ${firstProcess + 1}. Move it above, so an agent reads the product before the process.`,
      );
    }
  }
  return problems;
}

/** Why the UX thesis lacks a section, has them out of order, or keeps a slot after kickoff. */
export function uxProblems(text: string | undefined, kickoffPending: boolean): string[] {
  if (text === undefined) {
    return [
      `${uxFile}: missing. Add the UX thesis from the template, so each visible change has its reference product, screens, states and copy.`,
    ];
  }
  const headings = text
    .split('\n')
    .filter((line) => line.startsWith('## '))
    .map((line) => line.slice(3).trim());
  const found = uxSections.map((name) => headings.findIndex((heading) => heading.startsWith(name)));
  const problems = uxSections.flatMap((name, index) =>
    found[index] === -1
      ? [
          `${uxFile}: no "## ${name}" section. Add it back, so each visible change is built against it.`,
        ]
      : [],
  );
  const present = found.filter((index) => index !== -1);
  if (present.some((index, at) => at > 0 && index < (present[at - 1] ?? 0))) {
    problems.push(`${uxFile}: put the sections in this order: ${uxSections.join(', ')}.`);
  }
  if (!kickoffPending) {
    problems.push(
      ...CheckKickoffSlots.findSlots(uxFile, text).map(
        (slot) =>
          `${uxFile}:${slot.line}: a kickoff slot after kickoff. Write the product's own content, because each visible change is built against this page.`,
      ),
    );
  }
  return problems;
}

/** Why the product bar principle is missing, or missing from the principles index. */
export function productBarProblems(root: string): string[] {
  if (!existsSync(path.join(root, productBar))) {
    return [
      `${productBar}: missing. Restore the principle, because the UX thesis and the review rubric cite it.`,
    ];
  }
  const index = read(root, principlesIndex) ?? '';
  return index.split('\n').some((line) => targetsOf(line).includes('product-bar.md'))
    ? []
    : [`${principlesIndex}: no row for ./product-bar.md. Add it, so an agent finds the principle.`];
}

/** Every problem with the product-first guidance of the repository at `root`. */
export function guidanceProblems(root: string): string[] {
  return [
    ...agentsProblems(read(root, 'AGENTS.md')),
    ...uxProblems(read(root, uxFile), existsSync(path.join(root, 'KICKOFF.md'))),
    ...productBarProblems(root),
  ];
}
