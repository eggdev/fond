import { existsSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

import * as DocsFiles from '@tools/docs-files';
import { Option } from 'effect';

/**
 * A relative Markdown link, or an inline code path that starts at a repository
 * root folder, must name a file that exists. Fenced examples are skipped. A
 * code path is checked only when its parent folder exists, so an example of a
 * folder that a doc proposes is not an error. A code path right after "no",
 * "not" or "without" states an absence and is skipped.
 */
const roots = ['apps/', 'features/', 'packages/', 'docs/', 'tools/', '.agents/', '.github/'];
const ignored = /(?:^|\/)\.env(?:\.(?!example$)[^/]+)?$|NNNN|\.\.\./u;

export type Reference = {
  file: string;
  line: number;
  path: string;
  kind: 'code' | 'link' | 'directory';
};

function inCheckout(relative: string): boolean {
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function directoryProblem(root: string, destination: string): string | null {
  let target = root;
  for (const segment of destination.split(path.sep)) {
    try {
      target = realpathSync(path.join(target, segment));
    } catch {
      return 'does not exist.';
    }
    if (!inCheckout(path.relative(root, target))) {
      return null;
    }
  }
  return statSync(target).isDirectory() ? null : 'is not a directory.';
}

export function collectReferences(file: string, content: string): Reference[] {
  const references: Reference[] = [];
  const resolve = (token: string, kind: Reference['kind']) => {
    const value = token.replace(/[?#].*$/u, '').replace(/:\d+(?::\d+)?$/u, '');
    if (
      /^[a-z][a-z0-9+.-]*:/iu.test(value) ||
      value.startsWith('/') ||
      !(kind === 'directory' ? value.endsWith('/') : /\.[A-Za-z0-9]{1,10}$/u.test(value))
    ) {
      return null;
    }
    const fromPage = kind !== 'code' || value.startsWith('./') || value.startsWith('../');
    if (!fromPage && !roots.some((root) => value.startsWith(root))) {
      return null;
    }
    const target = path
      .normalize(fromPage ? path.join(path.dirname(file), value) : value)
      .replace(/\/$/u, '');
    return inCheckout(target) ? target : null;
  };
  for (const [index, line] of DocsFiles.blankFences(content).split('\n').entries()) {
    for (const match of line.matchAll(/`([^`\s]+)`/gu)) {
      if (
        /\b(?:no|not|without|missing)\s+$/iu.test(line.slice(0, match.index)) ||
        !Option.getOrThrow(Option.fromUndefinedOr(match[1])).includes('/')
      ) {
        continue;
      }
      if (/[*?<>$|()[\]{}!]/u.test(Option.getOrThrow(Option.fromUndefinedOr(match[1])))) {
        continue;
      }
      const target = resolve(Option.getOrThrow(Option.fromUndefinedOr(match[1])), 'code');
      if (target) {
        references.push({ file, line: index + 1, path: target, kind: 'code' });
      }
    }
    for (const match of line
      .replaceAll(/`[^`]*`/gu, (span) => ' '.repeat(span.length))
      .matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/gu)) {
      const token = Option.getOrThrow(Option.fromUndefinedOr(match[1]));
      const kind =
        !match[0].startsWith('!') && token.replace(/[?#].*$/u, '').endsWith('/')
          ? 'directory'
          : 'link';
      const target = resolve(token, kind);
      if (target) {
        references.push({ file, line: index + 1, path: target, kind });
      }
    }
  }
  return references;
}

export async function checkDocsFileRefs(root: string): Promise<string[]> {
  const errors: string[] = [];
  const checkout = realpathSync(root);
  const is = (target: string, kind: 'file' | 'directory') =>
    existsSync(path.join(root, target)) &&
    (kind === 'file'
      ? statSync(path.join(root, target)).isFile()
      : statSync(path.join(root, target)).isDirectory());
  for (const file of await DocsFiles.listDocs(root)) {
    for (const reference of collectReferences(file, await DocsFiles.readDoc(root, file))) {
      if (ignored.test(reference.path)) {
        continue;
      }
      if (reference.kind === 'directory') {
        const problem = directoryProblem(checkout, reference.path);
        if (problem) {
          errors.push(`${reference.file}:${reference.line}: \`${reference.path}\` ${problem}`);
        }
        continue;
      }
      if (is(reference.path, 'file')) {
        continue;
      }
      const parent = path.dirname(reference.path);
      if (reference.kind === 'code' && parent !== '.' && !is(parent, 'directory')) {
        continue;
      }
      errors.push(`${reference.file}:${reference.line}: \`${reference.path}\` does not exist.`);
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = await checkDocsFileRefs(process.cwd());
  if (errors.length) {
    console.error(
      [
        `Docs file reference check failed (${errors.length}).`,
        'Fix the path, or remove the invalid reference.',
        '',
        ...errors,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Docs file and directory references resolve.');
  }
}
