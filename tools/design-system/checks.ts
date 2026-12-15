import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import type { Located } from '@tools/design-system/baseline';
import * as System from '@tools/design-system/system';
import type { Meta, SystemModule } from '@tools/design-system/system';
import type { Finding } from '@tools/findings';

/**
 * The checks that need the whole system: a meta for every component, metas
 * that read as data with the shape of `ComponentMeta`, and design docs that
 * name only components that exist. See docs/contributing/setup/checks.md#design-system.
 */

const metaType = 'packages/design-system/ui/component-meta.ts';

/** The keys of `ComponentMeta`, and the keys of its `limits`. */
const metaKeys = new Set([
  'component',
  'whenNotToUse',
  'limits',
  'aliases',
  'replaces',
  'example',
  'allowedClasses',
  'allowedStyles',
]);
const limitKeys = new Set(['maxLabelChars', 'maxPerView']);

const isText = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const isTextList = (value: unknown) => Array.isArray(value) && value.every(isText);
const isRecord = (value: unknown): value is Meta =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isLiteral = (value: unknown) => ['string', 'number', 'boolean'].includes(typeof value);
/** Whether a value is `{ prop, value }`, with `value` a literal or a list of them. */
const isMatch = (item: unknown) =>
  isRecord(item) &&
  isText(item['prop']) &&
  (isLiteral(item['value']) ||
    (Array.isArray(item['value']) && item['value'].length > 0 && item['value'].every(isLiteral)));

/** The problems with the `limits` of one meta. */
function limitProblems(limits: unknown): string[] {
  if (limits === undefined) {
    return [];
  }
  if (!isRecord(limits)) {
    return ['needs `limits` as an object.'];
  }
  const problems = Object.keys(limits)
    .filter((item) => !limitKeys.has(item))
    .map((key) => `has the limit \`${key}\`, which the validator does not check.`);
  const chars = limits['maxLabelChars'];
  if (chars !== undefined && !(Number.isInteger(chars) && Number(chars) > 0)) {
    problems.push('needs `limits.maxLabelChars` as a whole number above 0.');
  }
  const view = limits['maxPerView'];
  if (
    view !== undefined &&
    !(
      isMatch(view) &&
      isRecord(view) &&
      (view['or'] === undefined || (Array.isArray(view['or']) && view['or'].every(isMatch))) &&
      Number.isInteger(view['max']) &&
      Number(view['max']) >= 0
    )
  ) {
    problems.push(
      'needs `limits.maxPerView` as `{ prop, value, max }`, with `value` a literal or a list of them, `or` a list of `{ prop, value }`, and `max` a whole number.',
    );
  }
  return problems;
}

/** The problems with the shape of one meta, as sentences. */
export function metaShapeProblems(meta: unknown, components: ReadonlySet<string>): string[] {
  if (!isRecord(meta)) {
    return ['is not an object.'];
  }
  const problems = Object.keys(meta)
    .filter((key) => !metaKeys.has(key))
    .map((key) => `has \`${key}\`, which \`ComponentMeta\` does not define.`);
  if (!isText(meta['component'])) {
    problems.push('has no `component` name.');
  } else if (!components.has(String(meta['component']))) {
    problems.push(
      `names \`${String(meta['component'])}\`, which the module does not export. It exports ${[...components].map((name) => `\`${name}\``).join(', ')}.`,
    );
  }
  const cases = meta['whenNotToUse'];
  if (
    !Array.isArray(cases) ||
    !cases.every(
      (item) =>
        isRecord(item) && isText(item['when']) && isText(item['why']) && isText(item['instead']),
    )
  ) {
    problems.push('needs `whenNotToUse` as a list of `{ when, why, instead }`, each a sentence.');
  }
  if (!isText(meta['example'])) {
    problems.push('needs an `example`: the canonical call.');
  }
  for (const key of ['aliases', 'replaces', 'allowedClasses', 'allowedStyles']) {
    if (meta[key] !== undefined && !isTextList(meta[key])) {
      problems.push(`needs \`${key}\` as a list of words.`);
    }
  }
  problems.push(...limitProblems(meta['limits']));
  return problems;
}

/**
 * The metadata findings. A module with no meta is a `missing-meta` finding,
 * which the baseline may hold. A meta that does not read as data or breaks
 * the shape fails outright, as does a `.meta.ts` file next to no module.
 */
export function metaFindings(root: string, modules: ReadonlyArray<SystemModule>) {
  const baselined: Located[] = [];
  const errors: Finding[] = [];
  const fix = `Give it the \`ComponentMeta\` shape of \`${metaType}\`, with literal values only.`;
  for (const module of modules) {
    const components = new Set(
      module.files.flatMap((file) => file.components.map(({ name }) => name)),
    );
    const first = module.files.find((file) => file.components.length > 0) ?? module.files[0];
    if (!existsSync(path.join(root, module.metaFile))) {
      if (!module.outside && first) {
        baselined.push({
          file: first.file,
          rule: 'design-system/missing-meta',
          text: module.metaFile,
          line: first.components[0]?.line,
          problem: `\`${[...components].join('`, `')}\` has no metadata at \`${module.metaFile}\`.`,
          fix: `Write it with the \`ComponentMeta\` shape of \`${metaType}\`, or list the module under "Outside the system" in the Components section of DESIGN.md.`,
        });
      }
      continue;
    }
    for (const { line, problem } of module.metaProblems) {
      errors.push({ id: 'design-system/invalid-meta', file: module.metaFile, line, problem, fix });
    }
    if (module.metas.length === 0 && module.metaProblems.length === 0) {
      errors.push({
        id: 'design-system/invalid-meta',
        file: module.metaFile,
        problem: 'The file exports no meta.',
        fix: 'Export one `const` for each component it describes, with `satisfies ComponentMeta`.',
      });
    }
    for (const { line, value } of module.metas) {
      for (const problem of metaShapeProblems(value, components)) {
        errors.push({
          id: 'design-system/invalid-meta',
          file: module.metaFile,
          line,
          problem: `The meta ${problem}`,
          fix,
        });
      }
    }
  }
  const known = new Set(modules.map(({ metaFile }) => metaFile));
  const { folders } = System.componentsSection(root);
  const metaDirs = new Set(folders.flatMap((folder) => [folder, path.dirname(folder)]));
  for (const dir of metaDirs) {
    const full = path.join(root, dir);
    for (const name of existsSync(full) ? readdirSync(full) : []) {
      const file = `${dir}/${name}`;
      if (name.endsWith('.meta.ts') && !known.has(file)) {
        errors.push({
          id: 'design-system/invalid-meta',
          file,
          problem: 'The meta sits next to no component module.',
          fix: 'Name it `<module>.meta.ts` after the module it describes, or delete it.',
        });
      }
    }
  }
  return { baselined, errors };
}

/** The design docs: DESIGN.md and every page under docs/design/. */
export function designDocs(root: string): string[] {
  const walk = (dir: string): string[] =>
    existsSync(path.join(root, dir))
      ? readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
          const file = `${dir}/${entry.name}`;
          if (entry.isDirectory()) {
            return walk(file);
          }
          return entry.name.endsWith('.md') ? [file] : [];
        })
      : [];
  return [
    ...(existsSync(path.join(root, 'DESIGN.md')) ? ['DESIGN.md'] : []),
    ...walk('docs/design'),
  ];
}

/** Every name that the system's packages export, components and types alike. */
function packageNames(root: string, modules: ReadonlyArray<SystemModule>) {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = `${dir}/${entry.name}`;
      if (entry.isDirectory() && entry.name !== 'node_modules') {
        walk(file);
      } else if (/\.[cm]?[jt]sx?$/u.test(entry.name)) {
        for (const [, name = ''] of readFileSync(path.join(root, file), 'utf-8').matchAll(
          /^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+(\w+)/gmu,
        )) {
          names.add(name);
        }
      }
    }
  };
  for (const dir of new Set(modules.map(({ packageRoot }) => packageRoot))) {
    if (existsSync(path.join(root, dir))) {
      walk(dir);
    }
  }
  return names;
}

const pascalIdentifier = /^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*$/u;
const camelOrPascalIdentifier = /^[A-Za-z][A-Za-z0-9]*$/u;

/**
 * The backticked names of each list in one table cell or line, such as
 * "`sheet`, `drawer`, and `dialog`", when the list names a real component.
 * Lowercase component lists are checked in table cells (to avoid flagging
 * prose option lists such as ``takes `label`, `error` and `children` ``).
 * A name followed by `(planned` is left out.
 */
function inventoryNames(cell: string, components: ReadonlySet<string>, inTable: boolean) {
  const lists: string[][] = [];
  let list: string[] = [];
  let end = -1;
  const matcher = inTable ? camelOrPascalIdentifier : pascalIdentifier;
  for (const match of cell.matchAll(/`([^`]+)`(\s*_?\(planned)?/gu)) {
    const between = end === -1 ? '' : cell.slice(end, match.index);
    if (end !== -1 && !/^\s*(?:,|\/|,?\s*(?:and|or|then))\s*(?:then\s*)?$/u.test(between)) {
      lists.push(list);
      list = [];
    }
    if (!match[2] && matcher.test(match[1] ?? '')) {
      list.push(match[1] ?? '');
    }
    end = (match.index ?? 0) + match[0].length;
  }
  lists.push(list);
  return lists
    .filter((names) => names.length > 1 && names.some((name) => components.has(name)))
    .flat();
}

/**
 * Each component that a design doc names and the system does not have. A doc
 * names a component four ways: by import path into a system folder, as a
 * call (`Stack(h, …)`) or element (`<Stack />`) in code, as the backticked
 * name that starts a table cell, such as a chooser row, or in a list of
 * backticked names that holds a real component. A name followed by
 * `(planned` is skipped.
 */
export function docsFindings(
  root: string,
  modules: ReadonlyArray<SystemModule>,
  docs: ReadonlyArray<string> = designDocs(root),
): Located[] {
  const components = new Set(
    modules.flatMap((module) =>
      module.files.flatMap((file) => file.components.map(({ name }) => name)),
    ),
  );
  const known = new Set([...components, ...packageNames(root, modules)]);
  const specifiers = new Map(
    modules.flatMap((module) =>
      module.files.flatMap(({ specifier }) => (specifier ? [[specifier, module]] : [])),
    ),
  );
  const prefixes = [
    ...new Set([...specifiers.keys()].map((item) => item.slice(0, item.lastIndexOf('/') + 1))),
  ];
  const found: Located[] = [];
  const flag = (file: string, line: number, text: string, problem: string) =>
    found.push({
      file,
      rule: 'design-system/unknown-component',
      text,
      line,
      problem,
      fix: 'Name a component the system exports, mark the name `(planned)`, or add the component.',
    });
  for (const file of docs) {
    for (const [index, line] of readFileSync(path.join(root, file), 'utf-8')
      .split('\n')
      .entries()) {
      for (const prefix of prefixes) {
        for (const [specifier = ''] of line.matchAll(
          new RegExp(`${prefix.replaceAll(/[.*+?^${}()|[\]\\/]/gu, '\\$&')}[\\w-]+`, 'gu'),
        )) {
          if (!specifiers.has(specifier)) {
            flag(
              file,
              index + 1,
              specifier,
              `\`${specifier}\` names a module that the system does not have.`,
            );
          }
        }
      }
      const codeNames = [...line.matchAll(/`([^`]+)`/gu)].flatMap(([, code = '']) => [
        ...[...code.matchAll(/(?:^|[^\w.])([A-Za-z][A-Za-z0-9]*)(?=\(h\b)/gu)].map(
          ([, name = '']) => name,
        ),
        ...[
          ...code.matchAll(
            /(?:^|[^\w.])<([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*)(?=\s[^>]*\/>|\s+\w+=)/gu,
          ),
        ].map(([, name = '']) => name),
      ]);
      const inTable = line.startsWith('|');
      const inInventory = line
        .split('|')
        .flatMap((cell) => inventoryNames(cell, components, inTable));
      const cells = inTable ? line.split('|') : [];
      const inCells = cells.flatMap((cell) => {
        const [, name = '', planned] = /^\s*`([^`]+)`(\s*_?\(planned)?/u.exec(cell) ?? [];
        return pascalIdentifier.test(name) && !planned ? [name] : [];
      });
      for (const name of new Set([...codeNames, ...inCells, ...inInventory])) {
        if (!known.has(name)) {
          flag(file, index + 1, name, `\`${name}\` is not a component of the design system.`);
        }
      }
    }
  }
  return found;
}
