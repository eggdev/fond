import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import * as CheckFileSize from '@tools/check-file-size';
import * as GuidanceStructure from '@tools/guidance-structure';
import * as ImportPolicyMjs from '@tools/lint/import-policy.mjs';

/**
 * The shape of each package and feature. A package has only section folders
 * and a few config files at its top. A feature has its gate, `model/`,
 * `web/`, `native/` and `journeys/`. The generators make these shapes; this check
 * rejects any other. An `AGENTS.md` file and its `CLAUDE.md` include can also
 * sit at the top. `check-journeys` checks the journeys, and `check-primitives`
 * checks that each one has a primitive. See
 * docs/contributing/architecture/index.md. The run also checks the shape of
 * the product-first guidance: see tools/guidance-structure.ts.
 */
const projectFiles = new Set([
  'package.json',
  'tsconfig.json',
  'tsconfig.lib.json',
  'tsconfig.spec.json',
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'vitest.config.ts',
]);
const packageFiles = new Set(projectFiles);
const featureFolders = new Set(['model', 'web', 'native', 'journeys']);
const skipped = new Set(['node_modules', 'out-tsc', 'dist']);

/** Each folder under `parent` with a package.json, as a repository path. */
function projects(root: string, parent: string): string[] {
  try {
    return readdirSync(path.join(root, parent), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${parent}/${entry.name}`)
      .filter((folder) => {
        try {
          return statSync(path.join(root, folder, 'package.json')).isFile();
        } catch {
          return false;
        }
      });
  } catch {
    return [];
  }
}

/** The top-level entries of a project that Git tracks or would track. */
function entries(root: string, folder: string) {
  const all = readdirSync(path.join(root, folder), { withFileTypes: true }).filter(
    (entry) => !skipped.has(entry.name) && entry.name !== '.gitkeep',
  );
  const ignored = CheckFileSize.ignoredByGit(
    root,
    all.map((entry) => `${folder}/${entry.name}`),
  );
  return all.filter((entry) => !ignored.has(`${folder}/${entry.name}`));
}

function packageProblems(root: string, folder: string): string[] {
  const names = Object.keys(ImportPolicyMjs.sections).join(', ');
  return entries(root, folder)
    .filter((entry) =>
      entry.isDirectory()
        ? !Object.hasOwn(ImportPolicyMjs.sections, entry.name)
        : !packageFiles.has(entry.name),
    )
    .map((entry) =>
      entry.isDirectory()
        ? `${folder}/${entry.name}/: not a section. Move the code into one of: ${names}.`
        : `${folder}/${entry.name}: a package keeps code in sections. Move the file into the section that owns it.`,
    );
}

function featureProblems(root: string, folder: string): string[] {
  const found = entries(root, folder);
  const problems = found
    .filter((entry) =>
      entry.isDirectory()
        ? !featureFolders.has(entry.name)
        : entry.name !== 'gate.ts' && !projectFiles.has(entry.name),
    )
    .map(
      (entry) =>
        `${folder}/${entry.name}${entry.isDirectory() ? '/' : ''}: a feature has only \`gate.ts\`, \`model/\`, \`web/\`, \`native/\` and \`journeys/\`. Move shared code into a package.`,
    );
  if (!found.some((entry) => entry.name === 'gate.ts' && entry.isFile())) {
    problems.push(
      `${folder}: has no \`gate.ts\`. Each feature has one gate. See docs/principles/one-gate-per-feature.md.`,
    );
  }
  return problems;
}

export function checkStructure(root: string): string[] {
  return [
    ...projects(root, 'packages').flatMap((folder) => packageProblems(root, folder)),
    ...projects(root, 'features').flatMap((folder) => featureProblems(root, folder)),
  ].toSorted();
}

if (import.meta.main) {
  const root = process.cwd();
  const shapes = checkStructure(root);
  const guidance = GuidanceStructure.guidanceProblems(root);
  if (shapes.length + guidance.length > 0) {
    console.error(
      [
        `Structure check failed (${shapes.length + guidance.length}).`,
        ...(shapes.length > 0
          ? [
              'A generator makes each shape: `nx g @tools/generators:package` or `:feature`.',
              'See docs/contributing/architecture/index.md.',
              '',
              ...shapes,
            ]
          : []),
        ...(guidance.length > 0
          ? ['', 'The product-first guidance: see docs/principles/product-bar.md.', '', ...guidance]
          : []),
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log(
      'Each package has only sections, each feature has its gate, and the guidance leads with the product.',
    );
  }
}
