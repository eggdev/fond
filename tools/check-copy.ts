import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as Findings from '@tools/findings';
import type { Finding } from '@tools/findings';
import ts from 'typescript';
import { parse } from 'yaml';

/**
 * Rejects filler and internal words in the strings, templates and JSX text of
 * product UI source, never its comments, and error copy with no next step, by
 * the rules of `tools/copy-rules.yaml` and `.clutch/copy-rules.yaml`. See
 * docs/contributing/setup/checks.md.
 */
const check = 'check-copy';
export const managedRules = 'tools/copy-rules.yaml';
export const projectRules = '.clutch/copy-rules.yaml';

/** One rule: a phrase, why it fails a person, and what to write instead. */
export type CopyRule = {
  readonly phrase: string;
  readonly reason: string;
  readonly use_instead: string;
  /** Only a string that says the phrase and nothing more fails, such as a bare "Something went wrong.". */
  readonly whole?: boolean;
};

/** Error copy names the next step: one of its sentences starts with a `next_actions` phrase. */
export type ErrorCopyRule = {
  readonly reason: string;
  readonly use_instead: string;
  readonly next_actions: ReadonlyArray<string>;
};

type CopyRules = {
  readonly paths: ReadonlyArray<string>;
  readonly skip: ReadonlyArray<string>;
  readonly rules: ReadonlyArray<CopyRule>;
  readonly error_copy?: ErrorCopyRule;
};

/** One rules file, whose `error_copy` can leave out a field that the other file gives. */
type RulesFile = Omit<CopyRules, 'error_copy'> & { readonly error_copy?: Partial<ErrorCopyRule> };

const said = (text: string) => text.trim().replaceAll(/\s+/gu, ' ').toLowerCase();
const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/** Throws with the file and the fix when a rules file has a bad field. */
function readRules(file: string, text: string): RulesFile {
  const data: Record<string, unknown> | null = parse(text);
  const fail = (problem: string): never => {
    throw new Error(`${file}: ${problem}`);
  };
  const list = (key: string): unknown[] => {
    const value = data?.[key] ?? [];
    return Array.isArray(value) ? value : fail(`\`${key}\` is a list.`);
  };
  const words = (value: unknown, where: string) =>
    typeof value === 'string' && value.trim() ? value : fail(`${where} as text.`);
  const field = (item: unknown, key: string, index: number) =>
    words(
      typeof item === 'object' && item ? Reflect.get(item, key) : '',
      `rule ${index + 1} needs \`${key}\``,
    );
  const errorCopy = data?.['error_copy'];
  if (errorCopy !== undefined && (typeof errorCopy !== 'object' || errorCopy === null)) {
    fail('`error_copy` has `reason`, `use_instead` and `next_actions`.');
  }
  const errorField = (key: 'reason' | 'use_instead') => {
    const value: unknown = errorCopy ? Reflect.get(errorCopy, key) : undefined;
    return value === undefined ? {} : { [key]: words(value, `\`error_copy.${key}\` is text`) };
  };
  const actions: unknown = errorCopy ? (Reflect.get(errorCopy, 'next_actions') ?? []) : [];
  return {
    paths: list('paths').map((item) => words(item, 'each `paths` entry is a glob')),
    skip: list('skip').map((item) => words(item, 'each `skip` entry is a glob')),
    rules: list('rules').map((item, index) => ({
      phrase: field(item, 'phrase', index),
      reason: field(item, 'reason', index),
      use_instead: field(item, 'use_instead', index),
      ...(typeof item === 'object' && item && Reflect.get(item, 'whole') === true
        ? { whole: true }
        : {}),
    })),
    ...(errorCopy
      ? {
          error_copy: {
            ...errorField('reason'),
            ...errorField('use_instead'),
            next_actions: (Array.isArray(actions)
              ? actions
              : fail('`error_copy.next_actions` is a list.')
            ).map((item) => words(item, 'each `error_copy.next_actions` entry is a phrase')),
          },
        }
      : {}),
  };
}

/**
 * The managed rules with the project's rules added, or the problem with a rules
 * file. The project's `next_actions` add to the managed ones; its `reason` and
 * `use_instead` replace them.
 */
export async function loadRules(root: string): Promise<CopyRules> {
  const all: {
    paths: string[];
    skip: string[];
    rules: CopyRule[];
  } = {
    paths: [],
    skip: [],
    rules: [],
  };
  const nextActions: string[] = [];
  let reason: string | undefined;
  let useInstead: string | undefined;
  let errorCopy = false;
  for (const file of [managedRules, projectRules]) {
    const text = await readFile(path.join(root, file), 'utf-8').catch(() => null);
    if (text !== null) {
      const more = readRules(file, text);
      all.paths.push(...more.paths);
      all.skip.push(...more.skip);
      all.rules.push(...more.rules);
      if (more.error_copy) {
        errorCopy = true;
        reason = more.error_copy.reason ?? reason;
        useInstead = more.error_copy.use_instead ?? useInstead;
        nextActions.push(...(more.error_copy.next_actions ?? []));
      }
    }
  }
  if (!errorCopy) {
    return all;
  }
  if (!reason || !useInstead || nextActions.length === 0) {
    throw new Error(
      `${managedRules}: \`error_copy\` needs \`reason\`, \`use_instead\` and at least one of \`next_actions\`.`,
    );
  }
  return {
    ...all,
    error_copy: { reason, use_instead: useInstead, next_actions: nextActions },
  };
}

/** The words of a string or template, with each substitution as `{}`, or null for any other node. */
function textOf(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((span) => `{}${span.literal.text}`)].join('');
  }
  return null;
}

/**
 * True for a key that holds error copy: its last camelCase word is `error`, or
 * it is `error` followed by `Message`, `Text`, `Body` or `Description`. So
 * `error`, `loadError` and `errorMessage` hold copy; `errorTitle`, `errorTint`
 * and `errors` do not.
 */
export function isErrorKey(name: string) {
  const words = name.split(/(?=[A-Z])|[_-]/u).map((word) => word.toLowerCase());
  const last = words.at(-1) ?? '';
  return (
    last === 'error' ||
    (words.at(-2) === 'error' && ['message', 'text', 'body', 'description'].includes(last))
  );
}

/** The strings a value can resolve to: through parentheses, `as`, `? :`, `??`, `||` and `&&`. */
function resultStrings(node: ts.Expression): ts.Expression[] {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return resultStrings(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return [...resultStrings(node.whenTrue), ...resultStrings(node.whenFalse)];
  }
  if (
    ts.isBinaryExpression(node) &&
    [
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.AmpersandAmpersandToken,
    ].includes(node.operatorToken.kind)
  ) {
    return resultStrings(node.right);
  }
  return textOf(node) === null ? [] : [node];
}

/**
 * The strings that `node` gives an error key: a property such as
 * `error: '…'`, a variable such as `const loadError = '…'`, a default such as
 * `({ errorMessage = '…' })`, or a JSX attribute such as `errorMessage="…"`.
 */
function errorValues(node: ts.Node): ts.Expression[] {
  if (
    (ts.isPropertyAssignment(node) ||
      ts.isVariableDeclaration(node) ||
      ts.isBindingElement(node) ||
      ts.isParameter(node)) &&
    (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
    isErrorKey(node.name.text) &&
    node.initializer
  ) {
    return resultStrings(node.initializer);
  }
  if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && isErrorKey(node.name.text)) {
    const value = node.initializer;
    if (value && ts.isStringLiteral(value)) {
      return [value];
    }
    return value && ts.isJsxExpression(value) && value.expression
      ? resultStrings(value.expression)
      : [];
  }
  return [];
}

/**
 * Each piece of text that can reach a person, with its line. A substitution
 * reads as `{}`. `error` is true for a string under an error key, such as
 * `error: 'The list could not load.'`.
 */
export function copyStrings(file: string, content: string) {
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
  const found: { text: string; line: number; error?: true }[] = [];
  const errors = new Set<ts.Node>();
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      return;
    }
    for (const value of errorValues(node)) {
      errors.add(value);
    }
    const text = ts.isJsxText(node) ? node.text : textOf(node);
    if (text !== null && (!ts.isJsxText(node) || text.trim())) {
      found.push({
        text,
        line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
        ...(errors.has(node) ? { error: true as const } : {}),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/**
 * True when one sentence of `copy` starts with a next step, or is only a
 * substitution that a caller fills. Copy with no space, such as a code word
 * like `signature_mismatch` or a tone like `error`, is not a sentence and passes.
 */
export function namesNextAction(copy: string, nextActions: ReadonlyArray<string>) {
  const text = said(copy);
  if (!/\s/u.test(text)) {
    return true;
  }
  const sentences = text.split(/(?<=[.!?;:])\s+|\s+[—–]\s+/u).map((part) => part.trim());
  return sentences.some(
    (sentence) =>
      /^\{\}[.!?]*$/u.test(sentence) ||
      nextActions.some((action) =>
        new RegExp(String.raw`^${escape(said(action))}(?![\w'])`, 'u').test(sentence),
      ),
  );
}

/** The findings of one file's copy against `rules`, and its error copy against `errorCopy`. */
export function findCopy(
  file: string,
  content: string,
  rules: ReadonlyArray<CopyRule>,
  errorCopy?: ErrorCopyRule,
): Finding[] {
  const matchers = rules.map((rule) => ({
    rule,
    pattern: new RegExp(String.raw`(?<![\w'])${escape(said(rule.phrase))}(?![\w'])`, 'u'),
  }));
  return copyStrings(file, content).flatMap(({ text, line, error }) => {
    const copy = said(text);
    const phrases: Finding[] = matchers
      .filter(({ rule, pattern }) =>
        rule.whole ? copy.replace(/[.!…]+$/u, '') === said(rule.phrase) : pattern.test(copy),
      )
      .map(({ rule }) => ({
        id: `${check}/${rule.whole ? 'bare-phrase' : 'phrase'}`,
        file,
        line,
        problem: `says "${rule.phrase}". ${rule.reason}`,
        fix: `Use instead: ${rule.use_instead}`,
      }));
    if (error && errorCopy && !namesNextAction(text, errorCopy.next_actions)) {
      phrases.push({
        id: `${check}/error-next-action`,
        file,
        line,
        problem: `the error "${text.trim()}" names no next step. ${errorCopy.reason}`,
        fix: `Use instead: ${errorCopy.use_instead}`,
      });
    }
    return phrases;
  });
}

/** The findings of the product UI source in `root`, by file and line. */
export async function checkCopy(root: string): Promise<Finding[]> {
  const rules = await loadRules(root);
  const skips = rules.skip.map((glob) => new Bun.Glob(glob));
  const files = new Set<string>();
  for (const glob of rules.paths) {
    for await (const file of new Bun.Glob(glob).scan({ cwd: root })) {
      if (!file.includes('node_modules/') && !skips.some((skip) => skip.match(file))) {
        files.add(file);
      }
    }
  }
  const findings: Finding[] = [];
  for (const file of files) {
    findings.push(
      ...findCopy(
        file,
        await readFile(path.join(root, file), 'utf-8'),
        rules.rules,
        rules.error_copy,
      ),
    );
  }
  return findings.toSorted((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
}

if (import.meta.main) {
  const findings = await checkCopy(process.cwd());
  Findings.writeFindings(process.cwd(), check, findings);
  if (findings.length > 0) {
    console.error(
      [
        `Copy check failed (${findings.length}).`,
        `Product copy says what happened and what to do. Rules: ${managedRules} and ${projectRules}. See docs/contributing/setup/checks.md.`,
        '',
        ...findings.map(Findings.formatFinding),
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Copy check passed.');
  }
}
