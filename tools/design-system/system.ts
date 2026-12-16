import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import * as Props from '@tools/design-system/props';
import type { Prop } from '@tools/design-system/props';
import * as ComponentPolicyMjs from '@tools/lint/component-policy.mjs';
import ts from 'typescript';

/**
 * Reads the design system as data: the folders that hold it, each component
 * module with its exports by host, the metadata next to it, and the props that
 * choose each component's look. It names no component and no token, so a
 * project's own system and metadata drive every check. tools/check-design-system.ts
 * writes the index that the design lint reads from it. See
 * docs/contributing/architecture/styling.md#component-metadata.
 */

/** The folders that hold the system when DESIGN.md has no Components section. */
export const defaultFolders = ['packages/design-system/ui/web', 'packages/design-system/ui/native'];

type Host = 'web' | 'native' | 'any';
type ModuleFile = {
  readonly file: string;
  readonly host: Host;
  readonly specifier: string | null;
  readonly components: ReadonlyArray<{ readonly name: string; readonly line: number }>;
};
export type Meta = Record<string, unknown> & { readonly component?: unknown };
export type SystemModule = {
  /** The module's folder and name, such as `packages/design-system/ui/button`. */
  readonly key: string;
  readonly name: string;
  /** Where its metadata lives, whether it exists or not. */
  readonly metaFile: string;
  readonly packageRoot: string;
  readonly files: ReadonlyArray<ModuleFile>;
  /** The pattern of DESIGN.md that puts it outside the system, or null. */
  readonly outside: string | null;
  readonly metas: ReadonlyArray<{ readonly line: number; readonly value: Meta }>;
  readonly metaProblems: ReadonlyArray<{ readonly line: number; readonly problem: string }>;
};

/**
 * The Components section of DESIGN.md. Its `- Folders:` line names the folders
 * that hold the system, in backticks. Its `- Outside the system:` line names
 * the modules that stay in the repository but that agents do not compose
 * from, as patterns such as `block-*`.
 */
export function componentsSection(root: string) {
  const file = path.join(root, 'DESIGN.md');
  const text = existsSync(file) ? readFileSync(file, 'utf-8') : '';
  const section = /^## Components[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/mu.exec(text)?.[1] ?? '';
  const listed = (label: string) => {
    const line = section
      .split('\n')
      .find((item) => new RegExp(`^\\s*[-*]\\s+${label}:`, 'iu').test(item));
    return line
      ? [...line.matchAll(/`([^`]+)`/gu)].map(([, value = '']) => value.replace(/\/$/u, ''))
      : [];
  };
  const folders = listed('Folders');
  return {
    folders: folders.length > 0 ? folders : defaultFolders,
    outside: listed('Outside the system'),
  };
}

/** The package that holds a folder: its root, its name and the import path of the folder. */
function packageOf(root: string, folder: string) {
  for (let dir = folder; dir && dir !== '.' && dir !== '/'; dir = path.dirname(dir)) {
    const manifest = path.join(root, dir, 'package.json');
    if (existsSync(manifest)) {
      const { name } = JSON.parse(readFileSync(manifest, 'utf-8')) as { name?: string };
      const inside = path.relative(dir, folder).split(path.sep).join('/');
      return {
        root: dir,
        name: name ?? null,
        specifier: name ? [name, inside].filter(Boolean).join('/') : null,
      };
    }
  }
  return { root: folder, name: null, specifier: null };
}

const exported = (node: ts.Node) =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node)?.some((item) => item.kind === ts.SyntaxKind.ExportKeyword) ?? false);

/** Whether a function/arrow declaration is an Effect UI view helper taking `h`. */
function isViewHelperParams(
  parameters: ts.NodeArray<ts.ParameterDeclaration>,
  source: ts.SourceFile,
): boolean {
  const first = parameters[0];
  if (!first) {
    return false;
  }
  const paramName = ts.isIdentifier(first.name) ? first.name.text : '';
  if (paramName === 'h' || paramName === '_h') {
    return true;
  }
  const typeText = first.type?.getText(source) ?? '';
  return /\b(?:Html\.H|Native\.H|ThemedH)\b/u.test(typeText);
}

const isPascalCase = (name: string) => /^[A-Z]/u.test(name);

function isComponentVariable(declaration: ts.VariableDeclaration, source: ts.SourceFile): boolean {
  if (!ts.isIdentifier(declaration.name)) {
    return false;
  }
  if (isPascalCase(declaration.name.text)) {
    return true;
  }
  const init = declaration.initializer;
  return Boolean(
    init &&
    (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) &&
    isViewHelperParams(init.parameters, source),
  );
}

function localComponentNames(source: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name &&
      (isPascalCase(statement.name.text) || isViewHelperParams(statement.parameters, source))
    ) {
      names.add(statement.name.text);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && isComponentVariable(declaration, source)) {
          names.add(declaration.name.text);
        }
      }
    }
  }
  return names;
}

function statementComponentExports(
  statement: ts.Statement,
  locals: ReadonlySet<string>,
): { name: string; node: ts.Node }[] {
  if (
    exported(statement) &&
    (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) &&
    statement.name &&
    (isPascalCase(statement.name.text) || locals.has(statement.name.text))
  ) {
    return [{ name: statement.name.text, node: statement }];
  }
  if (exported(statement) && ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations
      .filter(
        (d): d is ts.VariableDeclaration & { name: ts.Identifier } =>
          ts.isIdentifier(d.name) && locals.has(d.name.text),
      )
      .map((declaration) => ({ name: declaration.name.text, node: declaration }));
  }
  if (
    ts.isExportDeclaration(statement) &&
    !statement.isTypeOnly &&
    !statement.moduleSpecifier &&
    statement.exportClause &&
    ts.isNamedExports(statement.exportClause)
  ) {
    return statement.exportClause.elements
      .filter((element) => {
        const localName = element.propertyName?.text ?? element.name.text;
        return !element.isTypeOnly && (isPascalCase(element.name.text) || locals.has(localName));
      })
      .map((element) => ({ name: element.name.text, node: element }));
  }
  return [];
}

/**
 * Each component that a module exports, with its line: either a PascalCase
 * value (Effect UI `Component.make`/`define` or JSX component) or a
 * lowerCamelCase view helper function taking `h`. Type exports and plain
 * non-component helpers are left out.
 */
function componentExports(source: ts.SourceFile) {
  const locals = localComponentNames(source);
  return source.statements.flatMap((statement) =>
    statementComponentExports(statement, locals).map(({ name, node }) => ({
      name,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
    })),
  );
}

/** The value of a literal expression. A value that is not a literal throws its reason. */
function literalValue(node: ts.Expression): unknown {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
    return -Number(literalValue(node.operand));
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
    return node.kind === ts.SyntaxKind.TrueKeyword;
  }
  if (
    ts.isSatisfiesExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    return literalValue(node.expression);
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map(literalValue);
  }
  if (ts.isObjectLiteralExpression(node)) {
    return Object.fromEntries(
      node.properties.map((property) => {
        if (
          !ts.isPropertyAssignment(property) ||
          !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
        ) {
          throw new Error(`holds \`${property.getText()}\`, which is not a literal property`);
        }
        return [property.name.text, literalValue(property.initializer)];
      }),
    );
  }
  throw new Error(`holds \`${node.getText()}\`, which is not a literal`);
}

/** Each exported `const` of a `.meta.ts` file, read as data, and each value that is not a literal. */
export function readMetas(file: string) {
  const source = Props.parse(file, readFileSync(file, 'utf-8'));
  const metas: { line: number; value: Meta }[] = [];
  const problems: { line: number; problem: string }[] = [];
  for (const statement of source.statements) {
    if (!exported(statement) || !ts.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      const line = source.getLineAndCharacterOfPosition(declaration.getStart(source)).line + 1;
      try {
        if (!declaration.initializer) {
          throw new Error('has no value');
        }
        metas.push({ line, value: literalValue(declaration.initializer) as Meta });
      } catch (error) {
        problems.push({
          line,
          problem: `\`${declaration.name.getText()}\` ${(error as Error).message}.`,
        });
      }
    }
  }
  return { metas, problems };
}

const hostFolders = new Set(['web', 'native']);
const componentFile = /^(?![^.]*\.(?:.*\.)?(?:test|spec|meta|stories|d)\.)[^.].*\.[cm]?[jt]sx?$/u;
const hostSuffix = /(?:\.(native|ios|android|web))?\.[cm]?[jt]sx?$/u;

function hostOf(folder: string, fileName: string): Host {
  if (hostFolders.has(path.basename(folder))) {
    return path.basename(folder) as Host;
  }
  const suffix = hostSuffix.exec(fileName)?.[1];
  if (!suffix) {
    return 'any';
  }
  return suffix === 'web' ? 'web' : 'native';
}

/**
 * Each component module of the system. A module groups the files of one name
 * across hosts: `web/<name>.ts` with `native/<name>.ts`, and `<name>.tsx` with
 * `<name>.native.tsx`. Its metadata is `<name>.meta.ts` next to the files, or
 * next to the host folders when they share the name. A module that exports no
 * capitalized value holds no component.
 */
export function systemModules(root: string): SystemModule[] {
  const { folders, outside } = componentsSection(root);
  const outsidePatterns = outside.map((glob) => ({
    glob,
    pattern: ComponentPolicyMjs.globPattern(glob) as RegExp,
  }));
  const modules = new Map<string, Omit<SystemModule, 'files'> & { files: ModuleFile[] }>();
  for (const folder of folders) {
    const dir = path.join(root, folder);
    if (!existsSync(dir)) {
      continue;
    }
    const owner = packageOf(root, folder);
    const shared = hostFolders.has(path.basename(folder)) ? path.dirname(folder) : folder;
    const names = readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && componentFile.test(entry.name))
      .map((entry) => entry.name)
      .toSorted();
    for (const fileName of names) {
      const name = fileName.replace(hostSuffix, '');
      const file = `${folder}/${fileName}`;
      const key = `${shared}/${name}`;
      const source = Props.parse(file, readFileSync(path.join(dir, fileName), 'utf-8'));
      const components = componentExports(source);
      if (!modules.has(key)) {
        const metaFile = `${key}.meta.ts`;
        const read = existsSync(path.join(root, metaFile))
          ? readMetas(path.join(root, metaFile))
          : { metas: [], problems: [] };
        modules.set(key, {
          key,
          name,
          metaFile,
          packageRoot: owner.root,
          files: [],
          outside:
            outsidePatterns.find(({ pattern }) => pattern.test(name) || pattern.test(file))?.glob ??
            null,
          metas: read.metas,
          metaProblems: read.problems,
        });
      }
      modules.get(key)?.files.push({
        file,
        host: hostOf(folder, fileName),
        components,
        specifier: owner.specifier ? `${owner.specifier}/${name}` : null,
      });
    }
  }
  return [...modules.values()].filter((item) =>
    item.files.some(({ components }) => components.length > 0),
  );
}

/** A record with its keys sorted, so a written file changes only when its data does. */
const sorted = <T>(record: Record<string, T>) =>
  Object.fromEntries(Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)));

/** The fields of a meta that the lint reads, with each `instead` of `whenNotToUse`. */
function lintMeta(meta: Meta): Record<string, unknown> {
  const whenNotToUse = Array.isArray(meta['whenNotToUse']) ? (meta['whenNotToUse'] as Meta[]) : [];
  return {
    component: meta.component,
    instead: whenNotToUse.map((item) => item['instead']).filter((item) => typeof item === 'string'),
    ...Object.fromEntries(
      ['limits', 'replaces', 'allowedClasses', 'allowedStyles']
        .filter((field) => meta[field] !== undefined)
        .map((field) => [field, meta[field]]),
    ),
  };
}

/**
 * The index that the design lint reads, from the modules: each import path
 * with its module, host and components (with the first four props and eight
 * values of each, as many as a restyle message shows), the metas of each
 * module, and the packages that hold the system. Keys are sorted, so the file
 * changes only when the system does.
 */
export function systemIndex(root: string, modules: ReadonlyArray<SystemModule>) {
  const packageRoots = [...new Set(modules.map(({ packageRoot }) => packageRoot))].toSorted();
  const props = Props.propReader(
    root,
    packageRoots.map((dir) => ({ root: dir, name: packageOf(root, dir).name })),
  );
  const imports: Record<
    string,
    { module: string; host: Host; components: Record<string, Prop[]> }
  > = {};
  const metas: Record<string, ReturnType<typeof lintMeta>[]> = {};
  for (const module of modules) {
    for (const entry of module.files) {
      if (entry.specifier && entry.components.length > 0) {
        imports[entry.specifier] = {
          module: module.key,
          host: entry.host,
          components: Object.fromEntries(
            entry.components.map(({ name }) => [
              name,
              props(entry.file, name)
                .slice(0, 4)
                .map(({ prop, values }) => ({ prop, values: values.slice(0, 8) })),
            ]),
          ),
        };
      }
    }
    if (module.metas.length > 0) {
      metas[module.key] = module.metas.map(({ value }) => lintMeta(value));
    }
  }
  return {
    generated:
      'By tools/check-design-system.ts from the design system. Run `bun tools/check-design-system.ts` after changing a component or a meta.',
    packageRoots,
    imports: sorted(imports),
    metas: sorted(metas),
  };
}
