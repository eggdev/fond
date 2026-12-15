import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';

import * as Baseline from '@tools/design-system/baseline';
import * as System from '@tools/design-system/system';
import * as ComponentPolicyMjs from '@tools/lint/component-policy.mjs';

/**
 * Git custom merge driver for `.clutch/design-system.json` (%O %A %B %P).
 * Regenerates the deterministic design-system index from the merged tree and
 * writes it into `%A`, falling back to `git merge-file` on error.
 */
const ancestor = process.argv[2] ?? '';
const current = process.argv[3] ?? '';
const other = process.argv[4] ?? '';
const root = process.cwd();

try {
  const rendered = Baseline.formatJson(
    ComponentPolicyMjs.indexFile,
    System.systemIndex(root, System.systemModules(root)),
  );
  const indexPath = path.join(root, ComponentPolicyMjs.indexFile);
  if (current) {
    await Bun.write(current, rendered);
    if (existsSync(path.dirname(indexPath))) {
      copyFileSync(current, indexPath);
    }
    process.exit(0);
  }
} catch (error) {
  console.error(
    `merge-design-system fallback: ${error instanceof Error ? error.message : String(error)}`,
  );
}

const fallback = Bun.spawnSync(['git', 'merge-file', current, ancestor, other], {
  stdout: 'inherit',
  stderr: 'inherit',
});
process.exit(fallback.exitCode ?? 1);
