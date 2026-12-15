import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { validateWorkflowConfig } from '@/workflow/schema';
import type { WorkflowDefinition } from '@/workflow/schema';

export type DiscoveredWorkflow = {
  readonly name: string;
  readonly file: string;
  readonly relativeFile: string;
};

const machineSuffix = '.machine.ts';

/** Lists all `*.machine.ts` files under `<factoryRoot>/workflows/`, sorted alphabetically. */
export async function listWorkflowFiles(factoryRoot: string): Promise<DiscoveredWorkflow[]> {
  const dir = path.join(factoryRoot, 'workflows');
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
  return entries
    .filter((entry) => entry.endsWith(machineSuffix))
    .toSorted((a, b) => a.localeCompare(b, 'en'))
    .map((entry) => ({
      name: entry.slice(0, -machineSuffix.length),
      file: path.join(dir, entry),
      relativeFile: `workflows/${entry}`,
    }));
}

/** Imports one workflow machine file and validates its verified graph and runtime bindings. */
export async function loadWorkflowModule(
  file: string,
  expectedName?: string,
): Promise<{
  readonly config?: WorkflowDefinition;
  readonly problems: { readonly key: string; readonly reason: string }[];
}> {
  let loaded: globalThis.Record<string, unknown>;
  try {
    loaded = (await import(pathToFileURL(file).href)) as globalThis.Record<string, unknown>;
  } catch (error) {
    return {
      problems: [
        {
          key: '',
          reason: `Could not import workflow module: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
    };
  }
  const spec = loaded['workflowSpec'];
  if (typeof spec !== 'function') {
    return {
      problems: [{ key: 'workflowSpec', reason: 'Workflow machine must export workflowSpec().' }],
    };
  }
  try {
    return validateWorkflowConfig(spec(), loaded['workflowBindings'], expectedName);
  } catch (error) {
    return {
      problems: [
        { key: 'workflowSpec', reason: error instanceof Error ? error.message : String(error) },
      ],
    };
  }
}

/** Loads a named workflow from `<factoryRoot>/workflows/<name>.machine.ts`. */
export async function loadWorkflowByName(
  factoryRoot: string,
  name: string,
): Promise<WorkflowDefinition> {
  const file = path.join(factoryRoot, 'workflows', `${name}${machineSuffix}`);
  const { config, problems } = await loadWorkflowModule(file, name);
  if (!config) {
    const detail = problems.map((p) => (p.key ? `${p.key}: ${p.reason}` : p.reason)).join('; ');
    throw new Error(`Workflow "${name}" at ${file} is invalid: ${detail}`);
  }
  return config;
}
