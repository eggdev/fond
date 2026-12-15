import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isMap, isSeq, parseDocument } from 'yaml';

import type { Detection } from '@/detect-project';
import * as Format from '@/format';
import * as Git from '@/git';
import { loadTemplateSource } from '@/install/source';
import { writeEntry } from '@/install/write';
import { mergePackageJson } from '@/merge-package-json';
import type { Conflict } from '@/merge-package-json';
import { mergePrimitives } from '@/merge-primitives';
import * as ReviewSource from '@/review-source';
import type { ReviewFile } from '@/review-source';

type FileAction = { path: string; action: 'added' | 'replaced' | 'merged' };

/** A file that the project already has with other content. A person keeps, takes or merges it. */
type InstallDecision = { path: string; rule: 'managed' | 'seed' };
export type InstallAnswers = { keep: string[]; take: string[]; merge: string[] };

type Merged = { content: string; conflicts: Conflict[] };

/** Objects merge key by key, and lists keep the items of both. The template wins a clash. */
function mergeJson(project: string, template: string, keep?: (path: string) => boolean): Merged {
  const merged = mergePackageJson(JSON.parse(project), JSON.parse(template), keep);
  return { content: `${JSON.stringify(merged.manifest, null, 2)}\n`, conflicts: merged.conflicts };
}

/** How the merge rule combines the project's copy of a file with the template's, by file name. */
/** Adds the template's lines that the project lacks, for line-based files such as .gitignore. */
function mergeLines(project: string, template: string): Merged {
  const own = new Set(project.split('\n').map((line) => line.trim()));
  const missing = template
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !own.has(line));
  const content = missing.length
    ? `${project}\n\n# From Clutch\n${missing.join('\n')}\n`
    : `${project}\n`;
  return { content, conflicts: [] };
}

const mergers: globalThis.Record<
  string,
  (
    project: string,
    template: string,
    keep?: (path: string) => boolean,
    delivered?: (folder: string) => boolean,
  ) => Merged
> = {
  'package.json': mergeJson,
  // The registry keeps the project's primitives. Each shipped folder joins its primitive.
  'primitives.yaml': (project, template, _keep, delivered = () => false) =>
    mergePrimitives(project, template, delivered),
  // Agent hook configs. A project keeps its own hooks and settings, and gains the template's hooks.
  'settings.json': mergeJson,
  'hooks.json': mergeJson,
  '.gitignore': mergeLines,
  '.gitattributes': mergeLines,
};

const registryPath = 'docs/contributing/architecture/primitives.yaml';

/**
 * Removes each primitive from the copied registry when the project has no
 * file under any of its `code` roots. The template registers parts that stay
 * in the template, such as this installer.
 */
async function pruneRegistry(root: string, files: string[]) {
  const file = path.join(root, registryPath);
  const doc = parseDocument(await readFile(file, 'utf-8'));
  const primitives = doc.get('primitives');
  if (!isSeq(primitives)) {
    return;
  }
  const present = (code: string) => files.some((name) => name.startsWith(code));
  primitives.items = primitives.items.filter((item) => {
    const code = isMap(item) ? item.get('code') : undefined;
    return !isSeq(code) || code.items.some((entry) => present(String(entry)));
  });
  await writeFile(file, doc.toString());
}

/** The changelog that a new project starts with: a title and no entries. */
export const freshChangelog = { path: 'CHANGELOG.md', text: '# Changelog\n' };

export const branch = 'template/install';
export const manifestPath = '.template-install/manifest.json';

/** The files that `rev` tracks. */
async function listFiles(cwd: string, rev: string) {
  const out = await Git.gitOrThrow(cwd, 'ls-tree', '-r', '--name-only', rev);
  return out.split('\n').filter(Boolean);
}

/** The project's copy of each file at `rev`, with the same fingerprint as Clutch's copy. */
async function projectFiles(root: string, rev: string) {
  const listing = await ReviewSource.gitBytes(root, ['ls-tree', '-rz', rev]);
  const modes = new Map<string, string>();
  for (const record of listing.toString().split('\0').filter(Boolean)) {
    const [header, file] = record.split('\t');
    if (!header || !file) {
      throw new Error('Invalid git tree entry.');
    }
    const [mode, type] = header.split(' ');
    if (type === 'blob' && mode) {
      modes.set(file, mode);
    }
  }
  return {
    has: (file: string) => modes.has(file),
    read: async (file: string) => {
      const mode = modes.get(file);
      if (!mode) {
        return null;
      }
      const content = await ReviewSource.gitBytes(root, ['show', `${rev}:${file}`]);
      return { content, hash: ReviewSource.fingerprint(mode, content) };
    },
  };
}

const end = (text: string) => (text.endsWith('\n') ? text : `${text}\n`);

/** Clutch's copy and the project's copy of a seed file, between conflict markers, for a person to resolve. */
function withMarkers(mine: Buffer, theirs: Buffer) {
  return `<<<<<<< project\n${end(mine.toString())}=======\n${end(theirs.toString())}>>>>>>> clutch\n`;
}

type Planned = {
  writes: Map<string, ReviewFile>;
  merges: string[];
  marked: Map<string, string>;
  files: FileAction[];
  decisions: InstallDecision[];
  asked: Set<string>;
};

async function planInstall(
  source: Awaited<ReturnType<typeof loadTemplateSource>>,
  project: Awaited<ReturnType<typeof projectFiles>>,
  answers: InstallAnswers,
): Promise<Planned> {
  const planned: Planned = {
    writes: new Map(),
    merges: [],
    marked: new Map(),
    files: [],
    decisions: [],
    asked: new Set(),
  };
  for (const [file] of source.merge) {
    if (project.has(file)) {
      planned.merges.push(file);
      planned.files.push({ path: file, action: 'merged' });
    } else {
      planned.writes.set(file, source.merge.get(file) as ReviewFile);
      planned.files.push({ path: file, action: 'added' });
    }
  }
  for (const rule of ['managed', 'seed'] as const) {
    const files = rule === 'managed' ? source.managed : source.seed;
    for (const [file, theirs] of files) {
      const mine = await project.read(file);
      if (mine && mine.hash !== theirs.hash) {
        planned.asked.add(file);
      }
      if (!mine) {
        planned.writes.set(file, theirs);
        planned.files.push({ path: file, action: 'added' });
      } else if (mine.hash === theirs.hash) {
        continue;
      } else if (answers.take.includes(file)) {
        planned.writes.set(file, theirs);
        planned.files.push({ path: file, action: 'replaced' });
      } else if (answers.merge.includes(file) && rule === 'seed') {
        planned.marked.set(file, withMarkers(mine.content, theirs.content));
        planned.files.push({ path: file, action: 'merged' });
      } else if (!answers.keep.includes(file)) {
        planned.decisions.push({ path: file, rule });
      }
    }
  }
  return planned;
}

function checkAnswers(answers: InstallAnswers, asked: Set<string>) {
  for (const file of [...answers.keep, ...answers.take, ...answers.merge]) {
    if (!asked.has(file)) {
      throw new Error(
        `${file} needs no decision. Pass --keep, --take or --merge only for the files that install lists.`,
      );
    }
  }
}

/**
 * Plans the install of Clutch into an existing project from its default
 * branch. A file the project already has with other content needs a person's
 * answer. Until each one has an answer, nothing changes and no branch exists.
 * With every answer, it switches to a new branch, writes the files, the
 * installation manifest, and commits.
 */
export async function installTemplate(options: {
  project: Extract<Detection, { kind: 'existing' }>;
  template: string;
  answers?: Partial<InstallAnswers>;
}) {
  const { project, template } = options;
  const answers: InstallAnswers = { keep: [], take: [], merge: [], ...options.answers };
  const commit = await Git.gitOrThrow(template, 'rev-parse', 'HEAD');
  const source = await loadTemplateSource(template, commit);
  const mine = await projectFiles(project.root, project.defaultBranch);
  const planned = await planInstall(source, mine, answers);
  checkAnswers(answers, planned.asked);
  if (planned.decisions.length > 0) {
    return { status: 'decisions' as const, decisions: planned.decisions };
  }
  for (const name of planned.merges) {
    if (!Object.hasOwn(mergers, path.basename(name))) {
      throw new Error(
        `clutch.files.yaml: the merge rule supports ${Object.keys(mergers).join(' and ')}, not ${name}`,
      );
    }
  }

  const { root } = project;
  await Git.gitOrThrow(root, 'switch', '--quiet', '--create', branch, project.defaultBranch);
  for (const [name, file] of planned.writes) {
    await writeEntry(root, name, file);
  }
  for (const [name, content] of planned.marked) {
    await writeFile(path.join(root, name), content);
  }
  const conflicts: (Conflict & { file: string })[] = [];
  for (const name of planned.merges) {
    const merge = mergers[path.basename(name)];
    const incoming = source.merge.get(name);
    if (!merge || !incoming) {
      throw new Error(`Missing merge input for ${name}.`);
    }
    const merged = merge(
      await Git.gitOrThrow(root, 'show', `${project.defaultBranch}:${name}`),
      incoming.content.toString(),
    );
    await writeFile(path.join(root, name), merged.content);
    if (path.basename(name) === 'package.json') {
      await Format.formatFile(root, name);
    }
    conflicts.push(...merged.conflicts.map((conflict) => ({ file: name, ...conflict })));
  }

  // A project keeps its own release history, so it starts a fresh changelog.
  if (!mine.has(freshChangelog.path)) {
    await writeFile(path.join(root, freshChangelog.path), freshChangelog.text);
    planned.files.push({ path: freshChangelog.path, action: 'added' });
  }
  const copied = [...planned.writes.keys()];
  if (copied.includes(registryPath)) {
    const existing = await listFiles(root, project.defaultBranch);
    await pruneRegistry(root, [...existing, ...copied]);
  }

  const base = {
    branch: project.defaultBranch,
    commit: await Git.gitOrThrow(root, 'rev-parse', project.defaultBranch),
  };
  const markers = [...planned.marked.keys()];
  const manifest = {
    template: { commit },
    base,
    stage: 'survey',
    files: planned.files,
    conflicts,
    ...(markers.length > 0 ? { markers } : {}),
  };
  await mkdir(path.join(root, path.dirname(manifestPath)), { recursive: true });
  await writeFile(path.join(root, manifestPath), `${JSON.stringify(manifest, null, 2)}\n`);
  await Git.gitOrThrow(root, 'add', '--all');
  await Git.gitOrThrow(root, 'commit', '--quiet', '--message', 'Install template: copy files');
  return { status: 'installed' as const, manifest };
}
