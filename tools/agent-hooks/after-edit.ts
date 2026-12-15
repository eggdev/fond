import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import * as AgentHooksPayload from '@tools/agent-hooks/payload';
import type { Outcome, Payload, Run } from '@tools/agent-hooks/payload';

const lintable = /\.[cm]?[jt]sx?$/u;
const styles = /\.css$/u;

/**
 * The edited files that the design-system validator reads: metadata, the
 * design docs, and the packages that hold the system, as the index that
 * tools/check-design-system.ts writes names them.
 */
function designFiles(files: ReadonlyArray<string>, root: string) {
  const index = path.join(root, '.clutch/design-system.json');
  const packageRoots: string[] = existsSync(index)
    ? ((JSON.parse(readFileSync(index, 'utf-8')) as { packageRoots?: string[] }).packageRoots ?? [])
    : [];
  return files.filter(
    (file) =>
      file.endsWith('.meta.ts') ||
      file === 'DESIGN.md' ||
      file.startsWith('docs/design/') ||
      packageRoots.some((dir) => file.startsWith(`${dir}/`)),
  );
}

/**
 * After an edit, check the edited files only, so the agent sees a problem
 * before its next edit: the design-system validator for a design file (it
 * also refreshes the index the design lint reads), then the lint. Silent on
 * success. On a problem, exit 2: Claude Code and Codex both show stderr to the
 * agent after the tool ran.
 */
export function afterEdit(
  payload: Payload,
  root: string,
  runner: Run = AgentHooksPayload.run,
): Outcome {
  const files = AgentHooksPayload.editedFiles(payload, root).filter(
    (file) => !file.split('/').includes('node_modules') && existsSync(path.join(root, file)),
  );
  const problems: string[] = [];
  const design = designFiles(files, root);
  if (design.length) {
    const result = runner(['bun', 'tools/check-design-system.ts', '--hook', ...design], root);
    if (result.exitCode !== 0) {
      problems.push(result.output);
    }
  }
  const code = files.filter((file) => lintable.test(file));
  if (code.length) {
    const result = runner([path.join(root, 'node_modules/.bin/oxlint'), ...code], root);
    if (result.exitCode !== 0) {
      problems.push(result.output);
    }
  }
  const css = files.filter((file) => styles.test(file));
  if (css.length) {
    const result = runner([path.join(root, 'node_modules/.bin/stylelint'), ...css], root);
    if (result.exitCode !== 0) {
      problems.push(result.output);
    }
  }
  if (!problems.length) {
    return { exitCode: 0 };
  }
  return {
    exitCode: 2,
    stderr: [
      'Lint found problems in the file you edited. Fix them before your next edit.',
      'Each message names the fix and the page that owns the rule.',
      '',
      AgentHooksPayload.tail(problems.join('\n'), 60),
      '',
    ].join('\n'),
  };
}
