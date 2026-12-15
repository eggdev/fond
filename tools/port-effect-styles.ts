import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { __unstable__loadDesignSystem } from '@tailwindcss/node';
import { parse } from 'postcss';
import valueParser from 'postcss-value-parser';
import ts from 'typescript';

type Style = { [property: string]: string | number | null | Style };
type Compiler = Pick<
  Awaited<ReturnType<typeof __unstable__loadDesignSystem>>,
  'candidatesToCss' | 'getClassOrder'
>;

const camel = (name: string) =>
  name.replaceAll(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase());
const localProperty = /^--tw-/u;

/** Resolve Tailwind's internal property references or refuse the conversion.
 * An unset variable with no initial value can invalidate the entire declaration. */
function substitute(
  value: string,
  variables: Map<string, string>,
  active: ReadonlySet<string> = new Set(),
): string {
  return valueParser.stringify(valueParser(value).nodes, (node) => {
    if (node.type !== 'function' || node.value !== 'var') {
      return;
    }
    const name = node.nodes[0]?.value;
    if (!name || !localProperty.test(name)) {
      return;
    }
    if (active.has(name)) {
      throw new Error(`Circular utility variable: ${name}`);
    }
    const comma = node.nodes.findIndex((child) => child.type === 'div' && child.value === ',');
    const fallback = comma === -1 ? undefined : valueParser.stringify(node.nodes.slice(comma + 1));
    const replacement = variables.get(name) ?? fallback;
    if (replacement === undefined) {
      throw new Error(`Unresolved utility variable: ${name}`);
    }
    return substitute(replacement, variables, new Set([...active, name]));
  });
}

function record(style: Style, property: string, conditions: string[], value: string | number) {
  if (conditions.length === 0) {
    const conditional = style[property];
    if (conditional && typeof conditional === 'object') {
      conditional['default'] = value;
    } else {
      style[property] = value;
    }
    return;
  }
  const previous = style[property];
  const branches: Style =
    typeof previous === 'object' && previous !== null ? previous : { default: previous ?? null };
  style[property] = branches;
  const [condition, ...rest] = conditions;
  if (condition) {
    record(branches, condition, rest, value);
  }
}

/** Expand against the incoming project's installed stylesheet, in the compiler's cascade order. */
export function translateUtilities(classes: string, compiler: Compiler): Style {
  const tokens = [...new Set(classes.trim().split(/\s+/u).filter(Boolean))];
  const sorted = compiler
    .getClassOrder(tokens)
    .toSorted(([, a], [, b]) => Number((a ?? 0n) - (b ?? 0n)))
    .map(([name]) => name);
  const style: Style = {};
  const assigned = new Map<string, Set<string>>();
  const references = new Map<string, Set<string>>();
  for (const [index, css] of compiler.candidatesToCss(sorted).entries()) {
    const token = sorted[index];
    if (!css || !token) {
      throw new Error(`Unknown utility ${token}`);
    }
    const ast = parse(css);
    const defaults = new Map<string, string>();
    ast.walkAtRules('property', (rule) => {
      rule.walkDecls('initial-value', (d) => {
        defaults.set(rule.params, d.value);
      });
      rule.remove();
    });
    ast.walkAtRules((rule) => {
      if (rule.name !== 'media') {
        throw new Error(`Unsupported at-rule: @${rule.name}`);
      }
    });
    ast.walkRules((rule) => {
      // candidatesToCss escapes every punctuation mark in the candidate's own class.
      const { selector } = rule;
      const name = /^\.((?:\\.|[\w-])+)/u.exec(selector);
      if (name?.[1]?.replaceAll(/\\(.)/gu, '$1') !== token) {
        throw new Error(`Context selector needs a host adaptation: ${selector}`);
      }
      const suffix = selector.slice(name[0].length);
      if (suffix && !/^(?::[\w-]+|::[\w-]+|\[[\w-]+(?:=[\w"'-]+)?\])$/u.test(suffix)) {
        throw new Error(`Unsupported selector: ${selector}`);
      }
      const conditions = suffix ? [suffix] : [];
      let { parent } = rule;
      while (parent && parent.type !== 'root') {
        if (parent.type !== 'atrule' || parent.name !== 'media') {
          throw new Error(`Unsupported parent of ${selector}`);
        }
        conditions.push(`@media ${parent.params}`);
        ({ parent } = parent);
      }
      const variables = new Map(defaults);
      rule.each((node) => {
        if (node.type !== 'decl') {
          throw new Error(`Nested rule in ${selector}`);
        }
        if (localProperty.test(node.prop)) {
          variables.set(node.prop, node.value);
          const names = assigned.get(node.prop) ?? new Set<string>();
          names.add(token);
          assigned.set(node.prop, names);
        }
      });
      rule.walkDecls((d) => {
        for (const match of d.value.matchAll(/var\(\s*(--tw-[\w-]+)/gu)) {
          const [, variable] = match;
          if (!variable) {
            continue;
          }
          const names = references.get(variable) ?? new Set<string>();
          names.add(token);
          references.set(variable, names);
        }
        if (localProperty.test(d.prop)) {
          return;
        }
        if (d.important) {
          throw new Error(`Important declaration in ${selector}`);
        }
        let value: string | number = substitute(d.value, variables);
        if (/^border(?:-[a-z]+)?-width$/u.test(d.prop) && /^\d+px$/u.test(value)) {
          value = Number(value.slice(0, -2));
        }
        if (d.prop === 'box-shadow' && typeof value === 'string') {
          value = value.replaceAll('0 0 #0000, ', '');
        }
        if (value === '0px') {
          value = 0;
        }
        if (d.prop === 'opacity' && value.toString().endsWith('%')) {
          value = Number(String(value).slice(0, -1)) / 100;
        }
        record(style, camel(d.prop), conditions, value);
      });
    });
  }
  for (const [property, readers] of references) {
    for (const writer of assigned.get(property) ?? []) {
      if ([...readers].some((reader) => reader !== writer)) {
        throw new Error(
          `Utilities share ${property} across classes: ${writer}, ${[...readers].join(', ')}. Port their combined style explicitly.`,
        );
      }
    }
  }
  return style;
}

function isCall(node: ts.Node, name: string): node is ts.CallExpression {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === name
  );
}

export function portClassCalls(source: string, compiler: Compiler) {
  const file = ts.createSourceFile('component.ts', source, ts.ScriptTarget.Latest, true);
  const edits: { start: number; end: number; replacement: string }[] = [];
  const rules = new Map<string, { name: string; style: Style }>();
  const names = new Set<string>();
  function styleExpression(node: ts.Expression, base: string): string {
    if (ts.isStringLiteralLike(node)) {
      if (!node.text.trim()) {
        return 'null';
      }
      let rule = rules.get(node.text);
      if (!rule) {
        let name = base;
        let index = 2;
        while (names.has(name)) {
          name = `${base}${index++}`;
        }
        rule = { name, style: translateUtilities(node.text, compiler) };
        names.add(name);
        rules.set(node.text, rule);
      }
      return `styles.${rule.name}`;
    }
    if (ts.isConditionalExpression(node)) {
      return `(${node.condition.getText(file)} ? ${styleExpression(node.whenTrue, base)} : ${styleExpression(node.whenFalse, base)})`;
    }
    if (ts.isParenthesizedExpression(node)) {
      return styleExpression(node.expression, base);
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    ) {
      return `(${node.left.getText(file)} && ${styleExpression(node.right, base)})`;
    }
    throw new Error(`Dynamic class expression needs a port: ${node.getText(file)}`);
  }
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const attr =
        isCall(node, 'attr') &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        node.arguments[0].text === 'class';
      if (isCall(node, 'class') || attr) {
        const { expression } = node.expression;
        const elements = expression.getText(file).match(/\bh\.(\w+)/gu);
        const base = elements?.at(-1)?.slice(2) ?? 'root';
        const args = node.arguments.slice(attr ? 1 : 0);
        const styles: string[] = [];
        const custom: string[] = [];
        const argument = (arg: ts.Expression) => {
          if (
            (ts.isPropertyAccessExpression(arg) && arg.name.text === 'className') ||
            (ts.isIdentifier(arg) && arg.text === 'className')
          ) {
            custom.push(arg.getText(file));
          } else if (
            ts.isCallExpression(arg) &&
            ts.isIdentifier(arg.expression) &&
            arg.expression.text === 'cn'
          ) {
            for (const child of arg.arguments) {
              argument(child);
            }
          } else if (ts.isArrayLiteralExpression(arg)) {
            for (const child of arg.elements) {
              argument(child);
            }
          } else {
            styles.push(styleExpression(arg, base));
          }
        };
        for (const arg of args) {
          argument(arg);
        }
        if (styles.length) {
          const computed = [`stylex.props(${styles.join(', ')}).className`, ...custom].join(', ');
          edits.push({ start: expression.end, end: node.end, replacement: `.class(${computed})` });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  if (edits.length === 0) {
    throw new Error('No static builder classes found.');
  }
  let result = source;
  for (const edit of edits.toSorted((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.replacement + result.slice(edit.end);
  }
  const converted = ts.createSourceFile('component.ts', result, ts.ScriptTarget.Latest, true);
  let helperUsed = false;
  function findHelper(node: ts.Node) {
    if (ts.isImportDeclaration(node)) {
      return;
    }
    if (ts.isIdentifier(node) && node.text === 'cn') {
      helperUsed = true;
    }
    ts.forEachChild(node, findHelper);
  }
  findHelper(converted);
  if (!helperUsed) {
    for (const statement of converted.statements.toReversed()) {
      if (!ts.isImportDeclaration(statement)) {
        continue;
      }
      const bindings = statement.importClause?.namedBindings;
      if (!statement.importClause || !bindings || !ts.isNamedImports(bindings)) {
        continue;
      }
      const kept = bindings.elements.filter((item) => item.name.text !== 'cn');
      if (kept.length === bindings.elements.length) {
        continue;
      }
      if (kept.length || statement.importClause?.name) {
        const updated = ts.factory.updateImportDeclaration(
          statement,
          statement.modifiers,
          ts.factory.updateImportClause(
            statement.importClause,
            statement.importClause.isTypeOnly,
            statement.importClause.name,
            kept.length ? ts.factory.updateNamedImports(bindings, kept) : undefined,
          ),
          statement.moduleSpecifier,
          statement.attributes,
        );
        result =
          result.slice(0, statement.getStart(converted)) +
          ts.createPrinter().printNode(ts.EmitHint.Unspecified, updated, converted) +
          result.slice(statement.end);
      } else {
        result = result.slice(0, statement.getStart(converted)) + result.slice(statement.end);
      }
    }
  }
  const fixture = Object.fromEntries([...rules.values()].map(({ name, style }) => [name, style]));
  return {
    component: `import * as stylex from '@stylexjs/stylex';\nimport {styles} from './styles';\n${result}`,
    styles: `import * as stylex from '@stylexjs/stylex';\n\nexport const styles = stylex.create(${JSON.stringify(fixture, null, 2)});\n`,
  };
}

if (import.meta.main) {
  const [theme, component, out] = Bun.argv.slice(2);
  if (!theme || !component || !out) {
    throw new Error(
      'Usage: bun run port:styles <source.css> <component.ts> <new-output-directory>',
    );
  }
  const compiler = await __unstable__loadDesignSystem(await readFile(theme, 'utf-8'), {
    base: path.dirname(path.resolve(theme)),
  });
  const output = portClassCalls(await readFile(component, 'utf-8'), compiler);
  await mkdir(out);
  await writeFile(path.join(out, 'styles.ts'), output.styles);
  await writeFile(path.join(out, path.basename(component)), output.component);
}
