import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { Array } from 'effect';
import { parse } from 'yaml';

const registryFile = 'docs/contributing/capabilities/registry.yaml';

const categories = [
  'Agent context',
  'Verification',
  'Lint & guardrails',
  'Trust',
  'Parallel work',
  'Review & merge',
  'Scale loops',
];
const phases = new Set(['P0', 'P1', 'P2', 'P3', 'P4', 'P5']);
const levels = new Set(['core', 'extra']);
const efforts = ['S', 'M', 'L', 'XL'];
const workflowFields = ['on', 'uses', 'run', 'pinned'];

export type WorkflowMatch = { on?: string; uses?: string; run?: string; pinned?: boolean };

export type Rule =
  | { file: string; min?: number; exclude?: string[] }
  | { grep: { files: string; pattern: string } }
  | { script: string }
  | { target: string }
  | { workflow: WorkflowMatch }
  | { yaml: { file: string; path: string; in?: (string | number | boolean)[] } }
  | { remote: string }
  | { factory: 'agents' | 'check' }
  | { any: Rule[] }
  | { all: Rule[] };

export type CapabilityEntry = {
  id: string;
  name: string;
  category: string;
  phase: string;
  level: 'core' | 'extra';
  effort: string;
  research?: { rank: number; priority: number; adoption_top: number };
  doc: string;
  detect: Rule[];
  partial_if?: Rule[];
};

/** A problem in the registry. `id` names the entry, `field` the YAML path inside it. */
export type RegistryError = { id: string; field: string; message: string };

type Data = globalThis.Record<string, unknown>;

function isObject(value: unknown): value is Data {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

const text = (value: unknown) => typeof value === 'string' && value.length > 0;

/** The problem with the body of one rule kind, or nothing when it is fine. */
const kindChecks: globalThis.Record<string, (value: unknown) => string | undefined> = {
  file: (value) => (text(value) ? undefined : 'Expected a glob.'),
  grep: (value) =>
    isObject(value) && text(value['files']) && text(value['pattern'])
      ? undefined
      : 'Expected { files: <glob>, pattern: <regex> }.',
  script: (value) => (text(value) ? undefined : 'Expected a script name.'),
  target: (value) => (text(value) ? undefined : 'Expected a target name.'),
  workflow: (value) =>
    isObject(value) &&
    Array.isReadonlyArrayNonEmpty(Object.keys(value)) &&
    Object.keys(value).every((key) => workflowFields.includes(key))
      ? undefined
      : `Expected one or more of ${workflowFields.join(', ')}.`,
  yaml: (value) =>
    isObject(value) &&
    text(value['file']) &&
    text(value['path']) &&
    Object.keys(value).every((key) => ['file', 'path', 'in'].includes(key)) &&
    (value['in'] === undefined ||
      (globalThis.Array.isArray(value['in']) &&
        value['in'].length > 0 &&
        value['in'].every((item) => ['string', 'number', 'boolean'].includes(typeof item))))
      ? undefined
      : 'Expected { file: <path>, path: <dotted path>, in: [<value>, ...] }, where in is optional.',
  remote: (value) => (text(value) ? undefined : 'Expected a probe name.'),
  factory: (value) =>
    value === 'agents' || value === 'check' ? undefined : 'Expected agents or check.',
};

function checkRule(rule: unknown, at: string, fail: (field: string, message: string) => void) {
  if (!isObject(rule)) {
    fail(at, 'Expected a rule map.');
    return;
  }
  const kinds = Object.keys(rule).filter(
    (key) => key in kindChecks || key === 'any' || key === 'all',
  );
  const kind = kinds[0];
  if (kinds.length !== 1 || !kind) {
    fail(at, 'Expected exactly one rule kind.');
    return;
  }
  const extra = Object.keys(rule).filter(
    (key) => key !== kind && !(kind === 'file' && (key === 'min' || key === 'exclude')),
  );
  for (const key of extra) {
    fail(`${at}.${key}`, 'Unknown key.');
  }
  const body = rule[kind];
  if (kind === 'any' || kind === 'all') {
    if (!globalThis.Array.isArray(body) || body.length === 0) {
      fail(`${at}.${kind}`, 'Expected a list of rules.');
      return;
    }
    for (const [index, child] of body.entries()) {
      checkRule(child, `${at}.${kind}[${index}]`, fail);
    }
    return;
  }
  const check = kindChecks[kind];
  if (!check) {
    fail(at, 'Unknown rule kind.');
    return;
  }
  const problem = check(body);
  if (problem) {
    fail(`${at}.${kind}`, problem);
  }
}

function checkRules(value: unknown, field: string, fail: (field: string, message: string) => void) {
  if (!globalThis.Array.isArray(value) || value.length === 0) {
    fail(field, 'Expected a list of rules.');
    return;
  }
  for (const [index, rule] of value.entries()) {
    checkRule(rule, `${field}[${index}]`, fail);
  }
}

/** Field checks for one entry. Each returns a problem, or nothing when the value is fine. */
const fieldChecks: globalThis.Record<string, (value: unknown) => string | undefined> = {
  name: (value) => (text(value) ? undefined : 'Expected a name.'),
  category: (value) =>
    categories.includes(String(value)) ? undefined : `Expected one of ${categories.join(', ')}.`,
  phase: (value) =>
    phases.has(String(value)) ? undefined : `Expected one of ${[...phases].join(', ')}.`,
  level: (value) => (levels.has(String(value)) ? undefined : 'Expected core or extra.'),
  effort: (value) =>
    efforts.includes(String(value)) ? undefined : `Expected one of ${efforts.join(', ')}.`,
  doc: (value) =>
    typeof value === 'string' && /^docs\/contributing\/capabilities\/[a-z0-9-]+\.md$/u.test(value)
      ? undefined
      : 'Expected a page under docs/contributing/capabilities/.',
};

function checkEntry(entry: Data, index: number, errors: RegistryError[]) {
  const id = typeof entry['id'] === 'string' ? entry['id'] : `#${index}`;
  const fail = (field: string, message: string) => errors.push({ id, field, message });
  if (typeof entry['id'] !== 'string' || !/^[a-z][a-z0-9_]*$/u.test(entry['id'])) {
    fail('id', 'Expected a snake_case id.');
  }
  for (const [field, check] of Object.entries(fieldChecks)) {
    const problem = check(entry[field]);
    if (problem) {
      fail(field, problem);
    }
  }
  checkRules(entry['detect'], 'detect', fail);
  if (entry['partial_if'] !== undefined) {
    checkRules(entry['partial_if'], 'partial_if', fail);
  }
}

/** Checks parsed registry data. Returns the entries only when there is no error. */
export function validateRegistry(data: unknown) {
  const errors: RegistryError[] = [];
  if (!isObject(data) || data['version'] !== 1 || !globalThis.Array.isArray(data['capabilities'])) {
    errors.push({ id: '', field: '', message: 'Expected version: 1 and a capabilities list.' });
    return { errors };
  }
  const seen = new Set<string>();
  for (const [index, entry] of (data['capabilities'] as unknown[]).entries()) {
    if (!isObject(entry)) {
      errors.push({ id: `#${index}`, field: '', message: 'Expected a map.' });
      continue;
    }
    checkEntry(entry, index, errors);
    if (typeof entry['id'] === 'string') {
      if (seen.has(entry['id'])) {
        errors.push({ id: entry['id'], field: 'id', message: 'The id is used twice.' });
      }
      seen.add(entry['id']);
    }
  }
  return errors.length > 0
    ? { errors }
    : { capabilities: data['capabilities'] as CapabilityEntry[], errors };
}

/**
 * Each capability has one page, and each page has one capability. `pages`
 * lists the Markdown files in the capabilities folder, without `index.md`.
 */
export function docProblems(capabilities: CapabilityEntry[], pages: string[]) {
  const errors: RegistryError[] = [];
  const documented = new Set(capabilities.map((entry) => entry.doc));
  for (const entry of capabilities) {
    if (!pages.includes(entry.doc)) {
      errors.push({
        id: entry.id,
        field: 'doc',
        message: `${entry.doc} does not exist. Write the page.`,
      });
    }
  }
  for (const page of pages) {
    if (!documented.has(page)) {
      errors.push({
        id: '',
        field: 'doc',
        message: `${page} has no capability in the registry. Add the entry, or delete the page.`,
      });
    }
  }
  return errors;
}

/** Checks a registry built into the release binary. Its pages stay in Clutch, so they are not checked. */
export function builtInRegistry(registry: string) {
  return validateRegistry(parse(registry));
}

/** Reads and checks the registry in `root`, and its page for each capability. */
export async function loadRegistry(root: string) {
  const result = validateRegistry(parse(await readFile(path.join(root, registryFile), 'utf-8')));
  if (!result.capabilities) {
    return result;
  }
  const folder = path.dirname(registryFile);
  const names = await readdir(path.join(root, folder));
  const pages = names
    .filter((name) => name.endsWith('.md') && name !== 'index.md')
    .map((name) => `${folder}/${name}`);
  const errors = docProblems(result.capabilities, pages);
  return errors.length > 0 ? { errors } : result;
}
