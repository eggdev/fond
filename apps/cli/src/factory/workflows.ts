import type { Dirent } from 'node:fs';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { namePattern } from '@/factory/common';
import type { Problem } from '@/factory/tree';
import * as Discover from '@/workflow/discover';
import type { WorkflowDefinition } from '@/workflow/schema';

export type WorkflowEntry = {
  readonly name: string;
  readonly file: string;
  readonly config?: WorkflowDefinition;
};

const name = new RegExp(namePattern, 'u');
const readme = 'README.md';
const machineSuffix = '.machine.ts';
const proofSuffixes = ['.machine.dfy', '.machine.dfy.gen'];

async function listDir(dir: string): Promise<Dirent[]> {
  try {
    const items = await readdir(dir, { withFileTypes: true });
    return items
      .filter((item) => !item.name.startsWith('.'))
      .toSorted((a, b) => a.name.localeCompare(b.name, 'en'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/** Reads every non-empty, non-comment file path listed in `LemmaScript-files.txt`. */
async function readProofManifest(project: string): Promise<Set<string> | null> {
  const manifestPath = path.join(project, 'LemmaScript-files.txt');
  if (!existsSync(manifestPath)) {
    return null;
  }
  const text = await readFile(manifestPath, 'utf-8');
  const entries = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const [filePath] = line.split(/\s+/u);
    if (filePath) {
      entries.add(filePath.replaceAll('\\', '/'));
    }
  }
  return entries;
}

function checkSkills(
  config: WorkflowDefinition | undefined,
  project: string,
  file: string,
  problems: Problem[],
) {
  for (const step of config?.steps ?? []) {
    if (
      step.skill !== undefined &&
      !existsSync(path.join(project, '.agents', 'skills', step.skill, 'SKILL.md'))
    ) {
      problems.push({
        file,
        key: `workflowBindings.steps.${step.id}.skill`,
        reason: `No file .agents/skills/${step.skill}/SKILL.md.`,
      });
    }
  }
}

/**
 * Reads `workflows/` inside the factory tree, validates each `<name>.machine.ts`
 * definition, checks sibling Dafny proof artifacts and verifies manifest registration
 * in `LemmaScript-files.txt`.
 */
export async function readWorkflows(
  factoryRoot: string,
  project: string,
  problems: Problem[],
): Promise<WorkflowEntry[]> {
  const dir = path.join(factoryRoot, 'workflows');
  const items = await listDir(dir);
  if (items.length === 0) {
    return [];
  }
  const manifest = await readProofManifest(project);
  const workflows: WorkflowEntry[] = [];
  const machineNames = new Set<string>();

  for (const item of items) {
    const file = `workflows/${item.name}`;
    if (item.name === readme) {
      continue;
    }
    if (!item.isFile()) {
      problems.push({
        file,
        key: '',
        reason: 'Unexpected folder. Each workflow is a file workflows/<name>.machine.ts.',
      });
      continue;
    }
    if (proofSuffixes.some((suffix) => item.name.endsWith(suffix))) {
      continue;
    }
    if (!item.name.endsWith(machineSuffix)) {
      problems.push({
        file,
        key: '',
        reason: 'Unexpected file. Each workflow is a file workflows/<name>.machine.ts.',
      });
      continue;
    }
    const base = item.name.slice(0, -machineSuffix.length);
    if (!name.test(base)) {
      problems.push({
        file,
        key: '',
        reason: 'The workflow name must be lowercase kebab case.',
      });
      continue;
    }
    machineNames.add(base);
    const fullPath = path.join(dir, item.name);
    const { config, problems: loadProblems } = await Discover.loadWorkflowModule(fullPath, base);
    for (const problem of loadProblems) {
      problems.push({ file, key: problem.key, reason: problem.reason });
    }
    checkSkills(config, project, file, problems);
    for (const suffix of proofSuffixes) {
      const proofFile = path.join(dir, `${base}${suffix}`);
      if (!existsSync(proofFile)) {
        problems.push({
          file,
          key: 'proof',
          reason: `Missing LemmaScript proof artifact workflows/${base}${suffix}. Run \`lsc gen --backend=dafny\` on this file.`,
        });
      }
    }
    const projectRel = path.relative(project, fullPath).replaceAll('\\', '/');
    if (manifest === null) {
      problems.push({
        file,
        key: 'proof',
        reason: `Missing LemmaScript-files.txt at the project root. Add ${projectRel} to it.`,
      });
    } else if (!manifest.has(projectRel)) {
      problems.push({
        file,
        key: 'proof',
        reason: `${projectRel} is not listed in LemmaScript-files.txt.`,
      });
    }
    workflows.push({
      name: base,
      file,
      ...(config === undefined ? {} : { config }),
    });
  }

  for (const item of items) {
    if (!item.isFile()) {
      continue;
    }
    const matchedSuffix = proofSuffixes.find((suffix) => item.name.endsWith(suffix));
    if (matchedSuffix) {
      const base = item.name.slice(0, -matchedSuffix.length);
      if (!machineNames.has(base)) {
        problems.push({
          file: `workflows/${item.name}`,
          key: '',
          reason: `Orphan proof artifact with no matching workflows/${base}${machineSuffix}.`,
        });
      }
    }
  }

  return workflows;
}
