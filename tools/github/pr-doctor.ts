import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as Stack from '@tools/github/stack';
import type { Run } from '@tools/github/stack';

/** Checks the pinned GitHub CLI and its sign-in. */
export async function prDoctor(run: Run, root: string) {
  const problems: string[] = [];
  const mise = await readFile(path.join(root, 'mise.toml'), 'utf-8');
  const pinned = Stack.pinnedGh(mise);
  const gh = await run(['gh', '--version']);
  const version = Stack.ghVersion(gh.out);
  if (!pinned) {
    problems.push('mise.toml does not pin gh. Add a line such as gh = "2.103.3" under [tools].');
  } else if (version !== pinned) {
    problems.push(
      `gh is ${version ?? 'missing'}, but mise.toml pins ${pinned}. Run: mise install, then use mise exec -- bun run pr.`,
    );
  }
  const auth = await run(['gh', 'auth', 'status']);
  if (!auth.ok) {
    problems.push('gh is not signed in. Run: gh auth login');
  }
  for (const problem of problems) {
    console.error(problem);
  }
  if (problems.length === 0) {
    console.log(`gh ${version} is ready.`);
  }
  return problems.length === 0 ? 0 : 1;
}
