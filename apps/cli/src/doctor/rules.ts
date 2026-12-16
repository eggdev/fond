import path from 'node:path';

import { Array } from 'effect';
import { parse } from 'yaml';

import { loadClutchConfig } from '@/clutch-config/load';
import type { Rule, WorkflowMatch } from '@/doctor/registry';
import * as Check from '@/factory/check';

type Outcome = 'pass' | 'fail' | 'unknown';
export type RuleResult = { outcome: Outcome; evidence: string[] };

/** What every rule reads: the tracked files, listed once, and their text. */
export type Context = {
  root: string;
  files: string[];
  remote: boolean;
  /** Evaluates a `remote:` rule against GitHub. Only `--remote` provides it. */
  probe?: (name: string) => Promise<RuleResult>;
  read: (file: string) => Promise<string | undefined>;
};

/** The text of a tracked file. An untracked file, or one deleted from the working tree, is absent. */
async function readTracked(root: string, tracked: Set<string>, file: string) {
  const handle = Bun.file(path.join(root, file));
  return tracked.has(file) && (await handle.exists()) ? handle.text() : undefined;
}

/** A context for `root`. `files` is the output of `git ls-files`. Each file is read at most once. */
export function context(root: string, files: string[], remote = false): Context {
  const tracked = new Set(files);
  const cache = new Map<string, Promise<string | undefined>>();
  const read = (file: string) => {
    let text = cache.get(file);
    if (!text) {
      text = readTracked(root, tracked, file);
      cache.set(file, text);
    }
    return text;
  };
  return { root, files, remote, read };
}

const pass = (evidence: string[]): RuleResult => ({ outcome: 'pass', evidence });
const fail: RuleResult = { outcome: 'fail', evidence: [] };

function matching(files: string[], glob: string, exclude: string[] = []) {
  const include = new Bun.Glob(glob);
  const skip = exclude.map((pattern) => new Bun.Glob(pattern));
  return files.filter(
    (file) => include.match(file) && !skip.some((pattern) => pattern.match(file)),
  );
}

async function json(
  ctx: Context,
  file: string,
): Promise<globalThis.Record<string, unknown> | undefined> {
  const text = await ctx.read(file);
  if (text === undefined) {
    return undefined;
  }
  try {
    return parse(text) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The values under `key` anywhere in `value`, such as every `uses:` in a workflow. */
function collect(value: unknown, key: string, found: unknown[] = []): unknown[] {
  if (globalThis.Array.isArray(value)) {
    for (const item of value) {
      collect(item, key, found);
    }
  } else if (typeof value === 'object' && value !== null) {
    for (const [name, child] of Object.entries(value)) {
      if (name === key) {
        found.push(child);
      }
      collect(child, key, found);
    }
  }
  return found;
}

function events(on: unknown): string[] {
  if (typeof on === 'string') {
    return [on];
  }
  if (globalThis.Array.isArray(on)) {
    return on.map(String);
  }
  return typeof on === 'object' && on !== null ? Object.keys(on) : [];
}

const pinnedRef = /@[0-9a-f]{40}$/u;

function workflowMatches(doc: globalThis.Record<string, unknown>, match: WorkflowMatch) {
  // YAML 1.1 reads a bare `on:` key as the boolean true.
  const on = doc['on'] ?? doc['true'];
  const uses = collect(doc['jobs'], 'uses').map(String);
  const runs = collect(doc['jobs'], 'run').map(String);
  if (match.on && !events(on).includes(match.on)) {
    return false;
  }
  if (match.uses && !uses.some((ref) => ref.startsWith(match.uses as string))) {
    return false;
  }
  if (match.run && !runs.some((script) => new RegExp(match.run as string, 'u').test(script))) {
    return false;
  }
  const remote = uses.filter((ref) => !ref.startsWith('./') && !ref.startsWith('docker://'));
  return !match.pinned || (remote.length > 0 && remote.every((ref) => pinnedRef.test(ref)));
}

function targetsOf(doc: globalThis.Record<string, unknown> | undefined): object {
  const nx = doc?.['nx'] as { targets?: object } | undefined;
  return (doc?.['targets'] as object | undefined) ?? nx?.targets ?? {};
}

/** The first `package.json` or `project.json` that defines the Nx target `name`. */
async function targetIn(ctx: Context, name: string) {
  const files = ['package.json', ...matching(ctx.files, '**/{project,package}.json')];
  const docs = await Promise.all(files.map((file) => json(ctx, file)));
  return files.find((_, index) => Object.hasOwn(targetsOf(docs[index]), name));
}

/** The value that `dotted` leads to in `doc`, or undefined. Only own keys count. */
function valueAt(doc: unknown, dotted: string): unknown {
  let value = doc;
  for (const key of dotted.split('.')) {
    if (typeof value !== 'object' || value === null || !Object.hasOwn(value, key)) {
      return undefined;
    }
    // nosemgrep: prototype-pollution-loop -- reads only, and Object.hasOwn skips inherited keys.
    value = (value as globalThis.Record<string, unknown>)[key];
  }
  return value;
}

/** True when `value` is not empty: `{}`, `[]`, `''`, null and a missing value do not count. */
function hasValue(value: unknown) {
  if (value === undefined || value === null || value === '') {
    return false;
  }
  return typeof value !== 'object' || Array.isReadonlyArrayNonEmpty(Object.keys(value));
}

/** The items of `value` that `allowed` names: the value itself, or the items of a list. */
const allowedIn = (value: unknown, allowed: ReadonlyArray<unknown>) =>
  (globalThis.Array.isArray(value) ? value : [value]).filter((item) => allowed.includes(item));

/** The factory tree root from the project root, or a result that says why it is unknown. */
async function factoryRoot(ctx: Context): Promise<string | RuleResult> {
  const loaded = await loadClutchConfig(ctx.root);
  if (loaded.kind === 'invalid') {
    return { outcome: 'unknown', evidence: ['clutch.yaml is not valid'] };
  }
  return Check.factoryTreeRoot(loaded.kind === 'loaded' ? loaded.config : undefined);
}

/** `agents`: git tracks an agent file in the tree. `check`: the tree in the working tree passes `clutch factory --check`. */
async function factoryRule(rule: { factory: 'agents' | 'check' }, ctx: Context) {
  const root = await factoryRoot(ctx);
  if (typeof root !== 'string') {
    return root;
  }
  if (rule.factory === 'agents') {
    const found = matching(ctx.files, path.posix.join(root, 'agents/*/agent.md'));
    return found.length > 0 ? pass(found) : fail;
  }
  const { counts, problems } = await Check.checkFactoryTree(path.join(ctx.root, root), ctx.root);
  if (counts.agents === 0) {
    return fail;
  }
  return problems.length === 0
    ? pass(['clutch factory --check passes'])
    : {
        outcome: 'fail' as const,
        evidence: [
          `clutch factory --check finds ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`,
        ],
      };
}

/** Combines child results. An unknown child counts only when every child is unknown. */
function combine(kind: 'any' | 'all', results: RuleResult[]): RuleResult {
  const evidence = results.flatMap((result) => result.evidence);
  const known = results.filter((result) => result.outcome !== 'unknown');
  if (known.length === 0) {
    return { outcome: 'unknown', evidence };
  }
  if (kind === 'any') {
    return known.some((result) => result.outcome === 'pass') ? pass(evidence) : fail;
  }
  if (known.some((result) => result.outcome === 'fail')) {
    return fail;
  }
  return known.length === results.length ? pass(evidence) : { outcome: 'unknown', evidence };
}

type Evaluator = (rule: never, ctx: Context) => Promise<RuleResult>;

/** One evaluator per rule kind. `any` and `all` are in `evaluate`. */
const evaluators = {
  file: (rule: { file: string; min?: number; exclude?: string[] }, ctx: Context) => {
    const found = matching(ctx.files, rule.file, rule.exclude);
    return Promise.resolve(found.length >= (rule.min ?? 1) ? pass(found) : fail);
  },
  grep: async (rule: { grep: { files: string; pattern: string } }, ctx: Context) => {
    const pattern = new RegExp(rule.grep.pattern, 'u');
    const files = matching(ctx.files, rule.grep.files);
    const texts = await Promise.all(files.map((file) => ctx.read(file)));
    const found = files.filter((_, index) => pattern.test(texts[index] ?? ''));
    return found.length > 0 ? pass(found) : fail;
  },
  script: async (rule: { script: string }, ctx: Context) => {
    const doc = await json(ctx, 'package.json');
    const scripts = doc?.['scripts'];
    return typeof scripts === 'object' && scripts !== null && Object.hasOwn(scripts, rule.script)
      ? pass([`package.json scripts.${rule.script}`])
      : fail;
  },
  target: async (rule: { target: string }, ctx: Context) => {
    const file = await targetIn(ctx, rule.target);
    return file ? pass([`${file} target ${rule.target}`]) : fail;
  },
  workflow: async (rule: { workflow: WorkflowMatch }, ctx: Context) => {
    const files = matching(ctx.files, '.github/workflows/*.{yml,yaml}');
    const docs = await Promise.all(files.map((file) => json(ctx, file)));
    const found = files.filter((_, index) => {
      const doc = docs[index];
      return doc !== undefined && workflowMatches(doc, rule.workflow);
    });
    return found.length > 0 ? pass(found) : fail;
  },
  yaml: async (
    rule: { yaml: { file: string; path: string; in?: (string | number | boolean)[] } },
    ctx: Context,
  ) => {
    const { file, path: dotted, in: allowed } = rule.yaml;
    const value = valueAt(await json(ctx, file), dotted);
    if (allowed === undefined) {
      return hasValue(value) ? pass([`${file} ${dotted}`]) : fail;
    }
    const found = allowedIn(value, allowed);
    return found.length > 0 ? pass([`${file} ${dotted}: ${found.join(', ')}`]) : fail;
  },
  // A remote probe reads GitHub, and only with --remote.
  remote: (rule: { remote: string }, ctx: Context) =>
    ctx.remote && ctx.probe
      ? ctx.probe(rule.remote)
      : Promise.resolve({ outcome: 'unknown', evidence: [`remote ${rule.remote} not checked`] }),
  factory: factoryRule,
} satisfies globalThis.Record<string, Evaluator>;

/** Evaluates one rule against the repository in `ctx`. */
export async function evaluate(rule: Rule, ctx: Context): Promise<RuleResult> {
  if ('any' in rule || 'all' in rule) {
    const kind = 'any' in rule ? 'any' : 'all';
    const children = 'any' in rule ? rule.any : rule.all;
    return combine(kind, await Promise.all(children.map((child) => evaluate(child, ctx))));
  }
  if ('file' in rule) {
    return evaluators.file(rule, ctx);
  }
  if ('grep' in rule) {
    return evaluators.grep(rule, ctx);
  }
  if ('script' in rule) {
    return evaluators.script(rule, ctx);
  }
  if ('target' in rule) {
    return evaluators.target(rule, ctx);
  }
  if ('workflow' in rule) {
    return evaluators.workflow(rule, ctx);
  }
  if ('yaml' in rule) {
    return evaluators.yaml(rule, ctx);
  }
  if ('remote' in rule) {
    return evaluators.remote(rule, ctx);
  }
  return evaluators.factory(rule, ctx);
}
