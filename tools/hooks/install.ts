/**
 * Points Git at the hooks in .githooks/. The root `prepare` script runs this on
 * each `bun install`. Outside a Git work tree, such as a source archive, there
 * are no hooks to install.
 */
const inWorkTree = Bun.spawnSync(['git', 'rev-parse', '--is-inside-work-tree']).exitCode === 0;
if (inWorkTree) {
  const entries: ReadonlyArray<[string, string]> = [
    ['core.hooksPath', '.githooks'],
    ['merge.clutch-design-system.name', 'Regenerate .clutch/design-system.json'],
    ['merge.clutch-design-system.driver', 'bun tools/hooks/merge-design-system.ts %O %A %B %P'],
  ];
  for (const [key, value] of entries) {
    const set = Bun.spawnSync(['git', 'config', key, value]);
    if (set.exitCode !== 0) {
      console.error(`Could not set ${key}: ${set.stderr.toString().trim()}`);
      process.exit(1);
    }
  }
}
