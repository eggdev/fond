import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

/**
 * The props that choose a component's look, read from its code: each argument
 * after `h`, or each option of its options type, whose type is a union of
 * literals, and each boolean option that is not a state. A restyle message
 * offers them as the fix. See docs/contributing/architecture/styling.md#component-metadata.
 */

export type Prop = { readonly prop: string; readonly values: ReadonlyArray<string> };

/** A TypeScript source file, with parent links. */
export const parse = (file: string, text: string) =>
  ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);

/** Boolean options that name a state, not a look, so a restyle message does not offer them. */
const stateOption =
  /^(?:disabled|loading|checked|open|selected|required|readOnly|invalid|busy|pressed|expanded|active|multiple|autoFocus|default\w*)$/u;

/** Option names that choose a look by convention, so a restyle message offers them first. */
const lookProp =
  /^(?:variant|size|tone|intent|appearance|emphasis|density|layout|level|kind|color|shape)$/u;

type Aliases = Map<string, ts.TypeNode>;

/** The values of a union of literal types, following aliases in the same file, or null. */
function literalUnion(node: ts.TypeNode, aliases: Aliases, depth = 0): string[] | null {
  if (ts.isLiteralTypeNode(node)) {
    if (node.literal.kind === ts.SyntaxKind.NullKeyword) {
      return [];
    }
    return [
      ts.isStringLiteral(node.literal) || ts.isNumericLiteral(node.literal)
        ? node.literal.text
        : node.literal.getText(),
    ];
  }
  if (node.kind === ts.SyntaxKind.UndefinedKeyword) {
    return [];
  }
  if (ts.isUnionTypeNode(node)) {
    const parts = node.types.map((item) => literalUnion(item, aliases, depth));
    return parts.every((part) => part !== null) ? parts.flat() : null;
  }
  const alias =
    ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && depth < 4
      ? aliases.get(node.typeName.text)
      : undefined;
  return alias ? literalUnion(alias, aliases, depth + 1) : null;
}

/** Whether a type is `boolean`, alone or with `undefined`. */
const isBoolean = (node: ts.TypeNode): boolean =>
  node.kind === ts.SyntaxKind.BooleanKeyword ||
  (ts.isUnionTypeNode(node) &&
    node.types.some((item) => item.kind === ts.SyntaxKind.BooleanKeyword) &&
    node.types.every(
      (item) =>
        item.kind === ts.SyntaxKind.BooleanKeyword || item.kind === ts.SyntaxKind.UndefinedKeyword,
    ));

/** The type aliases that a file declares. */
const aliasesOf = (source: ts.SourceFile): Aliases =>
  new Map(
    source.statements
      .filter((statement) => ts.isTypeAliasDeclaration(statement))
      .map((statement) => [statement.name.text, statement.type]),
  );

/**
 * The parameters of an exported function or arrow function named `name`. For
 * a function with overloads, the implementation's, which takes every option.
 */
function parametersOf(source: ts.SourceFile, name: string) {
  const declarations = source.statements.filter(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  const declared = declarations.find((declaration) => declaration.body) ?? declarations[0];
  if (declared) {
    return declared.parameters;
  }
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      const init = statement.declarationList.declarations.find(
        (item) => ts.isIdentifier(item.name) && item.name.text === name,
      )?.initializer;
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        return init.parameters;
      }
    }
  }
  return null;
}

/**
 * Reads the props that choose a component's look: each argument after `h`, or
 * each option of an options type, whose type is a union of literals (with its
 * values), then each boolean option that is not a state.
 */
export function propReader(
  root: string,
  packages: ReadonlyArray<{ root: string; name: string | null }>,
) {
  const sources = new Map<string, ts.SourceFile>();
  const source = (file: string) => {
    let found = sources.get(file);
    if (!found) {
      found = parse(file, readFileSync(path.join(root, file), 'utf-8'));
      sources.set(file, found);
    }
    return found;
  };
  /** The file that a specifier imported from `from` names, or null. */
  const resolve = (from: string, specifier: string) => {
    const owner = packages.find(({ name }) => name && specifier.startsWith(`${name}/`));
    let base: string | null = null;
    if (specifier.startsWith('.')) {
      base = path.join(path.dirname(from), specifier);
    } else if (owner?.name) {
      base = path.join(owner.root, specifier.slice(owner.name.length + 1));
    }
    const found = base
      ? ['.ts', '.tsx', '/index.ts']
          .map((ext) => `${base}${ext}`)
          .find((item) => existsSync(path.join(root, item)))
      : undefined;
    return found ? found.split(path.sep).join('/') : null;
  };
  /** The declaration of a type reference in `file`, from the file itself or its import. */
  const typeOf = (file: string, node: ts.TypeNode | undefined) => {
    const aliases = aliasesOf(source(file));
    if (!node || !ts.isTypeReferenceNode(node) || !ts.isIdentifier(node.typeName)) {
      return { type: node, aliases };
    }
    const local = aliases.get(node.typeName.text);
    if (local) {
      return { type: local, aliases };
    }
    for (const statement of source(file).statements) {
      const bindings = ts.isImportDeclaration(statement)
        ? statement.importClause?.namedBindings
        : undefined;
      const element =
        bindings && ts.isNamedImports(bindings)
          ? bindings.elements.find((item) => item.name.text === node.typeName.getText())
          : undefined;
      const target =
        element &&
        ts.isImportDeclaration(statement) &&
        ts.isStringLiteral(statement.moduleSpecifier)
          ? resolve(file, statement.moduleSpecifier.text)
          : null;
      if (element && target) {
        const imported = aliasesOf(source(target));
        return {
          type: imported.get((element.propertyName ?? element.name).text),
          aliases: imported,
        };
      }
    }
    return { type: node, aliases };
  };
  return (file: string, component: string): Prop[] => {
    const found: Prop[] = [];
    const add = (prop: string, type: ts.TypeNode | undefined, aliases: Aliases) => {
      if (type && isBoolean(type)) {
        if (!stateOption.test(prop)) {
          found.push({ prop, values: [] });
        }
        return;
      }
      const values = type ? literalUnion(type, aliases) : null;
      if (values?.length) {
        found.push({ prop, values: [...new Set(values)] });
      }
    };
    const members = (type: ts.TypeNode | undefined, aliases: Aliases, depth = 0): void => {
      if (type && ts.isTypeLiteralNode(type)) {
        for (const member of type.members) {
          if (ts.isPropertySignature(member) && !ts.isComputedPropertyName(member.name)) {
            add(member.name.getText(), member.type, aliases);
          }
        }
      } else if (type && ts.isIntersectionTypeNode(type) && depth < 4) {
        for (const part of type.types) {
          members(part, aliases, depth + 1);
        }
      } else if (
        type &&
        ts.isTypeReferenceNode(type) &&
        ts.isIdentifier(type.typeName) &&
        depth < 4
      ) {
        members(aliases.get(type.typeName.text), aliases, depth + 1);
      }
    };
    for (const parameter of parametersOf(source(file), component)?.slice(1) ?? []) {
      const { type, aliases } = typeOf(file, parameter.type);
      if (type && (ts.isTypeLiteralNode(type) || ts.isIntersectionTypeNode(type))) {
        members(type, aliases);
      } else if (ts.isIdentifier(parameter.name)) {
        add(parameter.name.text, type, aliases);
      }
    }
    const rank = ({ prop, values }: Prop) => {
      if (values.length === 0) {
        return 2;
      }
      return lookProp.test(prop) ? 0 : 1;
    };
    return found.toSorted((a, b) => rank(a) - rank(b));
  };
}
