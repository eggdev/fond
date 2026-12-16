/** A GitHub label: its name, its color as six hex digits, and its description. */
export type Label = { name: string; color: string; description: string };

/** The prefixes that `clutch labels` owns. The workflow removes a stale label with one of them. */
export const ownedPrefixes = ['kind/', 'area/', 'size/'] as const;

const kinds: globalThis.Record<string, string> = {
  feat: 'A new feature. A minor release.',
  fix: 'A bug fix. A patch release.',
  docs: 'Documentation only.',
  refactor: 'A change that keeps the behavior.',
  perf: 'A faster or leaner path.',
  test: 'Tests only.',
  build: 'The build, dependencies or tooling.',
  ci: 'The CI workflows.',
  chore: 'Maintenance with no product change.',
  revert: 'Reverts an earlier change.',
};

/**
 * The label that a person adds when a change is one-way and the owner must
 * approve it. See docs/principles/two-way-doors.md. `risk/one-way-door` is
 * the tier that `clutch risk` gives from paths. This one is the person's call.
 */
const oneWayDoor: Label = {
  name: 'one-way-door',
  color: 'b60205',
  description: 'A person marked this change one-way. The owner approves it before it merges.',
};

/**
 * The label on a merged PR whose revert started. `bun run pr revert` adds it,
 * with the same color and description in tools/github/revert-pr.ts, so each
 * creates it the same way.
 */
const revertLabel: Label = {
  name: 'revert',
  color: 'e99695',
  description: 'Revert this merged PR: bun run pr revert opens the revert PR',
};

/**
 * The label that a person adds to a merged PR that exists to rehearse a revert,
 * before they add `revert`. The revert PR then carries it too, and it does not
 * count toward the revert metric. See
 * docs/contributing/operations/rollback.md#rehearsal.
 */
const drillLabel: Label = {
  name: 'drill',
  color: 'd4d4d4',
  description: 'A rehearsal: its revert does not count toward the revert metric.',
};

/**
 * The labels of the PR babysitter. It adds `babysit:stuck` when a cap or a
 * conflict stops it. A person adds `babysit:off` to keep it away from a PR.
 * See .agents/skills/babysit-pr/SKILL.md#bounds.
 */
const babysitLabels: Label[] = [
  {
    name: 'babysit:stuck',
    color: 'fbca04',
    description: 'The babysitter stopped here. Its Babysit log comment says why.',
  },
  { name: 'babysit:off', color: 'd4d4d4', description: 'The babysitter leaves this PR alone.' },
  {
    name: 'needs-owner',
    color: 'd93f0b',
    description: 'A question for the owner, when no T3 thread can reach them.',
  },
];

/** `kind/<type>` from a conventional title, such as `feat(cli)!: add x`, or nothing. */
export function kindLabel(title: string): Label | undefined {
  const type = /^(\w+)(?:\([^)]*\))?!?:\s/u.exec(title)?.[1];
  if (!type || !Object.hasOwn(kinds, type)) {
    return undefined;
  }
  const description = kinds[type];
  return description === undefined
    ? undefined
    : { name: `kind/${type}`, color: '1d76db', description };
}

/** The workspace folders that `package.json` names, such as `apps/*`, as globs for one folder. */
export function workspaceGlobs(manifest: unknown) {
  const workspaces = (manifest as { workspaces?: unknown } | null)?.workspaces;
  const list = globalThis.Array.isArray(workspaces)
    ? workspaces
    : (workspaces as { packages?: unknown } | undefined)?.packages;
  return globalThis.Array.isArray(list)
    ? list.filter((item): item is string => typeof item === 'string')
    : [];
}

/**
 * The area of one changed file. A file in a workspace package is the area of
 * that package's folder name, such as `area/cli` for `apps/cli/src/main.ts`.
 * Any other file is the area of its top folder without a leading dot, such
 * as `area/docs` or `area/github`. A file at the root is `area/root`.
 */
export function areaOf(file: string, workspaces: string[]) {
  const parts = file.split('/');
  for (const glob of workspaces) {
    const depth = glob.split('/').length;
    if (parts.length > depth && new Bun.Glob(glob).match(parts.slice(0, depth).join('/'))) {
      const area = parts[depth - 1];
      if (area !== undefined) {
        return area;
      }
    }
  }
  return parts.length === 1 ? 'root' : file.slice(0, file.indexOf('/')).replace(/^\.+/u, '');
}

/**
 * Files whose changed lines never count toward the size: lockfiles, test
 * snapshots, the snapshot that the migration generator writes, and the tracker.
 */
const sizeExcluded = [
  'bun.lock',
  '**/bun.lock',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  '**/*.snap',
  '**/migrations/**/snapshot.json',
  '.clutch/**',
];

/**
 * The changed lines of a change, from `git diff --numstat`: added plus
 * deleted, without the excluded files. A binary file counts no lines.
 */
export function changedLines(numstat: string, exclude: string[]) {
  const globs = [...sizeExcluded, ...exclude].map((pattern) => new Bun.Glob(pattern));
  let lines = 0;
  for (const row of numstat.split('\n').filter(Boolean)) {
    const [added, deleted, file] = row.split('\t');
    if (file !== undefined && !globs.some((glob) => glob.match(file))) {
      lines += (Number(added) || 0) + (Number(deleted) || 0);
    }
  }
  return lines;
}

const sizes = [
  { name: 'S', max: 100 },
  { name: 'M', max: 300 },
  { name: 'L', max: 800 },
  { name: 'XL', max: Infinity },
] as const;

/** `size/S` (up to 100 lines), `size/M` (300), `size/L` (800) or `size/XL`. */
type SizeLabel = Label & { name: `size/${(typeof sizes)[number]['name']}` };

export function sizeLabel(lines: number): SizeLabel {
  const size = sizes.find((item) => lines <= item.max) ?? sizes[3];
  const range = size.max === Infinity ? 'more than 800' : `up to ${size.max}`;
  return {
    name: `size/${size.name}`,
    color: 'ededed',
    description: `Changes ${range} lines, without lockfiles, snapshots and the tracker.`,
  };
}

/** The labels of a change: its kind from the title, and an area for each part it touches. */
export function changeLabels(title: string, files: string[], workspaces: string[]) {
  const areas = [...new Set(files.map((file) => areaOf(file, workspaces)))].toSorted();
  const kind = kindLabel(title);
  const apply: Label[] = [
    ...(kind ? [kind] : []),
    ...areas.map((area) => ({
      name: `area/${area}`,
      color: 'c5def5',
      description: `Changes ${area === 'root' ? 'files at the repository root' : area}.`,
    })),
  ];
  return { apply, define: [...apply, oneWayDoor, revertLabel, drillLabel, ...babysitLabels] };
}
