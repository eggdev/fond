import { lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as CheckDocsFileRefs from '@tools/check-docs-file-refs';
import * as CheckProofs from '@tools/check-proofs';
import * as KickoffPrimitives from '@tools/kickoff-primitives';
import { isNode, parse, parseDocument } from 'yaml';

/**
 * The first step of kickoff in a project made with `gh repo create --template`.
 * That copy carries Clutch's own records. This script applies `strip:` in
 * clutch.files.yaml: it removes each `remove` path, empties each `empty` path,
 * writes each `write` path with its text, drops each `config.drop` key from
 * clutch.yaml and sets each `config.set` key. It drops each proof of
 * LemmaScript-files.txt under a removed path. A text value of `config.set`
 * may name `{name}`, the repository name of the origin, and `{prefix}`, the
 * ticket prefix made from it. It drops each primitive of the registry whose
 * code it removed. A doc link to a file that it removed, or to a file in a
 * folder that it removed, then points at Clutch's copy on GitHub, so the doc
 * still resolves.
 *
 * It refuses in Clutch itself (any remote that names the template), in a
 * checkout with no remote, in a project that the installer set up, and after
 * kickoff. It touches no path that is a symlink or lies outside the checkout.
 * A second run changes nothing.
 *
 * The same rule tells the contract and journey checks when a base commit is
 * still the template's starter: see `starterAt`.
 */
export type Strip = {
  remove: string[];
  empty: string[];
  write: Record<string, string>;
  config: { drop: string[]; set: Record<string, unknown> };
};

export type StripResult = {
  removed: string[];
  emptied: string[];
  written: string[];
  relinked: string[];
};

/** The SCP form of a remote, `[user@]host:owner/name`, which has no scheme. */
const scpRemote = /^(?:[^@/:]+@)?([^/:]+):(.+)$/u;

/**
 * `owner/name` of a GitHub remote URL, or of a bare `owner/name`, in lower case.
 * A URL parses with `URL`, so a port or a user changes nothing. A remote on
 * another host keeps its host, so it never matches a GitHub repository.
 */
export function slug(url: string) {
  const text = url.trim().toLowerCase();
  const scp = scpRemote.exec(text);
  let host = 'github.com';
  let name = text;
  if (text.includes('://') && URL.canParse(text)) {
    const parsed = new URL(text);
    host = parsed.hostname;
    name = parsed.pathname;
  } else if (scp) {
    host = scp[1] ?? '';
    name = scp[2] ?? '';
  }
  name = name.replaceAll(/^\/+|\/+$/gu, '').replace(/\.git$/u, '');
  return ['github.com', 'www.github.com', 'ssh.github.com'].includes(host)
    ? name
    : `${host}/${name}`;
}

const repoOf = (text: string | null) =>
  (parse(text ?? '') as { template?: { repo?: string } } | null)?.template?.repo;

const templateRepo = async (root: string) =>
  repoOf(await readFile(path.join(root, 'clutch.yaml'), 'utf-8'));

/** lstat, so a symlink whose target is gone still counts. */
const exists = async (file: string) => Boolean(await lstat(file).catch(() => null));

/** Reads a file of a checkout or of a commit, or null when it is missing. */
type Read = (file: string) => Promise<string | null>;

/**
 * Why `read` is not a template copy with kickoff open, or null when it is.
 * `remotes` are the URLs of every remote. A template copy has KICKOFF.md, no
 * install manifest, and a remote, of which none names the template.
 */
async function notTemplateCopy(read: Read, remotes: string[]) {
  if ((await read('KICKOFF.md')) === null) {
    return 'KICKOFF.md is gone, so kickoff is done.';
  }
  if ((await read('.template-install/manifest.json')) !== null) {
    return 'The installer set up this project, and it copies no Clutch records.';
  }
  if (remotes.length === 0) {
    return "This checkout has no remote. Add your project's origin first: git remote add origin <url>.";
  }
  const template = slug(repoOf(await read('clutch.yaml')) ?? 'eggdev/clutch');
  if (remotes.some((url) => slug(url) === template)) {
    return `A remote names ${template}, the template itself. Run the strip in a project made from it, with no remote to the template.`;
  }
  return null;
}

/** Why the script must not run in `root`, or null when it may. `remotes` are the URLs of every remote. */
export function refusal(root: string, remotes: string[]) {
  return notTemplateCopy(async (file) => {
    const full = path.join(root, file);
    return (await exists(full)) ? readFile(full, 'utf-8') : null;
  }, remotes);
}

/** The URLs in the output of `git config --get-regexp '^remote\..*\.url$'`. */
const remotesIn = (output: string) =>
  output
    .split('\n')
    .map((line) => line.split(' ').slice(1).join(' '))
    .filter(Boolean);

/** Runs `git` in `root`, and gives its output, or null when it fails. */
async function git(root: string, ...args: string[]) {
  const proc = Bun.spawn(['git', '-C', root, ...args], { stdout: 'pipe', stderr: 'ignore' });
  const out = await new Response(proc.stdout).text();
  return (await proc.exited) === 0 ? out : null;
}

/** Runs git with these arguments, and gives its output, or null when it fails. */
export type Git = (args: string[]) => Promise<string | null>;

/**
 * Whether `commit` is still the template's starter, from positive evidence
 * only: the root commit that `gh repo create --template` made, in a full
 * clone (a shallow clone's boundary commit has no parent either), with
 * KICKOFF.md and no install manifest. Kickoff's first pull request replaces
 * the notes example against it. Any other commit keeps every hold.
 */
export async function isStarter(run: Git, commit: string) {
  const [shallow, sha, roots] = await Promise.all([
    run(['rev-parse', '--is-shallow-repository']),
    run(['rev-parse', '--verify', '--quiet', `${commit}^{commit}`]),
    run(['rev-list', '--max-parents=0', commit]),
  ]);
  const root =
    shallow?.trim() === 'false' &&
    Boolean(sha?.trim()) &&
    (roots ?? '').split('\n').includes(sha?.trim() ?? '');
  return (
    root &&
    (await run(['show', `${commit}:KICKOFF.md`])) !== null &&
    (await run(['show', `${commit}:.template-install/manifest.json`])) === null
  );
}

/** `isStarter` for a commit of the checkout at `root`. */
export const starterAt = (root: string, commit: string) =>
  isStarter((args) => git(root, ...args), commit);

/** The repository name of the origin remote, or of the first remote. */
export function nameOf(remotes: { name: string; url: string }[]) {
  const remote = remotes.find((item) => item.name === 'origin') ?? remotes[0];
  return remote ? (slug(remote.url).split('/').at(-1) ?? '') : '';
}

/** The ticket prefix of a repository name: its letters and digits in upper case, from the first letter. */
export const ticketPrefix = (name: string) =>
  name
    .toUpperCase()
    .replaceAll(/[^A-Z0-9]/gu, '')
    .replace(/^\d+/u, '') || 'T';

/**
 * Throws when `item`, or a folder on its way from `root`, is a symlink, or
 * when it resolves outside `root`. A missing part is fine: nothing follows it.
 */
async function guard(root: string, item: string) {
  const base = await realpath(root);
  const full = path.resolve(base, item);
  if (path.relative(base, full).startsWith('..') || path.isAbsolute(path.relative(base, full))) {
    throw new Error(`kickoff-strip: ${item} is outside the checkout.`);
  }
  let at = base;
  for (const part of path.relative(base, full).split(path.sep).filter(Boolean)) {
    at = path.join(at, part);
    const stat = await lstat(at).catch(() => null);
    if (stat?.isSymbolicLink()) {
      throw new Error(
        `kickoff-strip: ${path.relative(base, at)} is a symlink. Strip touches no symlink.`,
      );
    }
  }
}

/** Every Markdown file in `root`, outside node_modules and .git. */
async function markdown(root: string) {
  const files: string[] = [];
  for await (const file of new Bun.Glob('**/*.md').scan({ cwd: root, dot: true })) {
    if (!file.split('/').some((part) => /^(?:node_modules|\.git)$/u.test(part))) {
      files.push(file);
    }
  }
  return files.toSorted();
}

/** Empties a file, or a folder but its README.md. Returns the paths it removed, and whether it changed. */
async function empty(root: string, item: string) {
  const full = path.join(root, item);
  if (!item.endsWith('/')) {
    const changed = (await exists(full)) && Bun.file(full).size > 0;
    if (changed) {
      await writeFile(full, '');
    }
    return { gone: [], changed };
  }
  await mkdir(full, { recursive: true });
  const entries = await readdir(full);
  const names = entries.toSorted();
  const gone = names.filter((name) => !['README.md', '.gitkeep'].includes(name));
  for (const name of gone) {
    await rm(path.join(full, name), { recursive: true, force: true });
  }
  const left = await readdir(full);
  if (left.length === 0) {
    await writeFile(path.join(full, '.gitkeep'), '');
  }
  return {
    gone: gone.map((name) => `${item}${name}`),
    changed: gone.length > 0 || left.length === 0,
  };
}

/** The segments of a dotted key of clutch.yaml. A segment that names an object's prototype throws. */
export function keyPath(key: string) {
  const at = key.split('.');
  if (at.some((part) => ['__proto__', 'constructor', 'prototype'].includes(part))) {
    throw new Error(
      `kickoff-strip: the clutch.yaml key ${key} names a prototype, which it never sets.`,
    );
  }
  return at;
}

/** The YAML writer spaces flow maps its own way. The project's formatter puts them back. */
function format(file: string) {
  const run = Bun.spawnSync([process.execPath, 'x', 'oxfmt', file], { cwd: import.meta.dir });
  if (run.exitCode !== 0) {
    throw new Error(`oxfmt could not format ${path.basename(file)}: ${run.stderr}`);
  }
}

/**
 * Drops each dotted path of `config.drop` from clutch.yaml, and sets each of
 * `config.set`, with `{name}`, `{prefix}`, and `{prefix_lower}` filled from `name`. It keeps the
 * comments, and changes a key only when its value differs.
 */
async function editConfig(root: string, config: Strip['config'], name: string) {
  const file = path.join(root, 'clutch.yaml');
  const doc = parseDocument(await readFile(file, 'utf-8'));
  const changed: string[] = [];
  for (const key of config.drop.filter((item) => doc.hasIn(keyPath(item)))) {
    doc.deleteIn(keyPath(key));
    changed.push(key);
  }
  const prefix = ticketPrefix(name);
  for (const [key, template] of Object.entries(config.set)) {
    const value =
      typeof template === 'string'
        ? template
            .replaceAll('{name}', name)
            .replaceAll('{prefix}', prefix)
            .replaceAll('{prefix_lower}', prefix.toLowerCase())
        : template;
    const at = keyPath(key);
    const node: unknown = doc.getIn(at);
    const current: unknown = isNode(node) ? node.toJSON() : node;
    if (JSON.stringify(current) !== JSON.stringify(value)) {
      doc.setIn(at, doc.createNode(value));
      changed.push(key);
    }
  }
  if (changed.length === 0) {
    return [];
  }
  await writeFile(file, doc.toString());
  format(file);
  return changed.map((key) => `clutch.yaml ${key}`);
}

/** Points each relative doc link to a path in `gone` at `repo` on GitHub. Returns the docs it changed. */
async function relink(root: string, gone: string[], repo: string) {
  const changed: string[] = [];
  for (const file of await markdown(root)) {
    const content = await readFile(path.join(root, file), 'utf-8');
    const lines = content.split('\n');
    const stale = CheckDocsFileRefs.collectReferences(file, content).filter(
      (reference) => reference.kind === 'link' && KickoffPrimitives.isGone(gone, reference.path),
    );
    for (const { line, path: target } of stale) {
      lines[line - 1] = (lines[line - 1] ?? '').replaceAll(
        /\]\(([^)\s#]+)(#[^)\s]*)?\)/gu,
        (link: string, href: string, anchor = '') =>
          path.normalize(path.join(path.dirname(file), href)) === target
            ? `](https://github.com/${repo}/blob/main/${target}${anchor})`
            : link,
      );
    }
    const next = lines.join('\n');
    if (next !== content) {
      await guard(root, file);
      await writeFile(path.join(root, file), next);
      changed.push(file);
    }
  }
  return changed;
}

/** Applies `strip:` of clutch.files.yaml in `root`. `name` is the repository name of the project. */
export async function strip(root: string, name = ''): Promise<StripResult> {
  const list = parse(await readFile(path.join(root, 'clutch.files.yaml'), 'utf-8')) as {
    strip: Strip;
  };
  // Check every path and the name before the first change, so a refusal changes nothing.
  if (!name && Object.keys(list.strip.config.set).length > 0) {
    throw new Error(
      'kickoff-strip: no remote names the project, so clutch.yaml gets no project name.',
    );
  }
  for (const key of [...list.strip.config.drop, ...Object.keys(list.strip.config.set)]) {
    keyPath(key);
  }
  const write = list.strip.write ?? {};
  for (const item of [
    ...list.strip.remove,
    ...list.strip.empty,
    ...Object.keys(write),
    'clutch.yaml',
    KickoffPrimitives.registryFile,
    CheckProofs.manifestFile,
  ]) {
    await guard(root, item);
  }
  const removed: string[] = [];
  for (const item of list.strip.remove) {
    if (await exists(path.join(root, item))) {
      await rm(path.join(root, item), { recursive: true, force: true });
      removed.push(item);
    }
  }
  const emptied: string[] = [];
  for (const item of list.strip.empty) {
    const { gone, changed } = await empty(root, item);
    removed.push(...gone);
    if (changed) {
      emptied.push(item);
    }
  }
  const written: string[] = [];
  for (const [item, text] of Object.entries(write)) {
    const full = path.join(root, item);
    if (!(await exists(full)) || (await readFile(full, 'utf-8')) !== text) {
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, text);
      written.push(item);
    }
  }
  if (CheckProofs.pruneProofManifest(root, removed)) {
    emptied.push(CheckProofs.manifestFile);
  }
  emptied.push(
    ...(await editConfig(root, list.strip.config, name)),
    ...(await KickoffPrimitives.dropPrimitives(root, removed, format)),
  );
  const repo = await templateRepo(root);
  // A benchmark archive can already omit the suite. Its documentation links
  // still need the same destination as a full template copy.
  const relinked = repo ? await relink(root, [...list.strip.remove, ...removed], repo) : [];
  return { removed, emptied, written, relinked };
}

if (import.meta.main) {
  const root = process.cwd();
  // Each line is `remote.<name>.url <url>`.
  const lines = ((await git(root, 'config', '--get-regexp', String.raw`^remote\..*\.url$`)) ?? '')
    .split('\n')
    .filter(Boolean);
  const why = await refusal(root, remotesIn(lines.join('\n')));
  if (why) {
    console.error(`kickoff-strip: ${why}`);
    process.exit(1);
  }
  const named = lines.map((line) => ({
    name: line.split(' ')[0]?.replaceAll(/^remote\.|\.url$/gu, '') ?? '',
    url: line.split(' ').slice(1).join(' '),
  }));
  const { removed, emptied, written, relinked } = await strip(root, nameOf(named));
  console.log(`Removed ${removed.length} paths.`);
  console.log(`Emptied: ${emptied.join(', ') || 'nothing'}.`);
  console.log(`Wrote: ${written.join(', ') || 'nothing'}.`);
  console.log(`Linked ${relinked.length} docs to Clutch on GitHub: ${relinked.join(', ')}`);
}
