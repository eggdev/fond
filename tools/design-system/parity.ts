import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { Finding } from '@tools/findings';
import ts from 'typescript';

/**
 * Verifies cross-platform adapter parity between `packages/design-system/ui/web/`
 * and `packages/design-system/ui/native/`, and ensures shared component options
 * come from shared contracts in `packages/design-system/ui/*-options.ts`.
 * See docs/contributing/decisions/0013-effectcn-adapter-design-system.md.
 */
const webDir = 'packages/design-system/ui/web';
const nativeDir = 'packages/design-system/ui/native';
const optionsFile = 'packages/design-system/ui/options.ts';
const optionsSpecifierPrefix = '@repo/design-system/ui/';
const optionsSpecifier = '@repo/design-system/ui/*-options';

/** Documented platform-only modules that do not need a counterpart on the other host. */
const webOnlyFiles = new Set<string>();
const nativeOnlyFiles = new Set<string>(['theme.ts', 'option-sheet.ts']);

/** Documented platform-only value exports inside shared modules. */
const webOnlyExports = new Set<string>();
const nativeOnlyExports = new Set<string>(['listRow']);

type ParamInfo = {
  readonly optional: boolean;
  readonly typeText: string;
  readonly optionsType: string | null;
  readonly isPrimitive: boolean;
};

type ComponentExport = {
  readonly name: string;
  readonly line: number;
  readonly paramCount: number;
  readonly secondParam: ParamInfo | null;
};

const isExported = (node: ts.Node) =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ??
    false);

/** Whether a TypeScript type node is a simple primitive or literal union (such as `1 | 2`). */
function isPrimitiveType(typeNode: ts.TypeNode): boolean {
  if (
    typeNode.kind === ts.SyntaxKind.StringKeyword ||
    typeNode.kind === ts.SyntaxKind.NumberKeyword ||
    typeNode.kind === ts.SyntaxKind.BooleanKeyword ||
    ts.isLiteralTypeNode(typeNode)
  ) {
    return true;
  }
  if (ts.isUnionTypeNode(typeNode)) {
    return typeNode.types.every(isPrimitiveType);
  }
  return false;
}

/** Collects local alias -> owning module and exported symbol for shared option imports. */
type OptionIdentity = { readonly module: string; readonly symbol: string };

function optionsImports(source: ts.SourceFile): Map<string, OptionIdentity> {
  const imported = new Map<string, OptionIdentity>();
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !statement.moduleSpecifier.text.startsWith(optionsSpecifierPrefix)
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        imported.set(element.name.text, {
          module: statement.moduleSpecifier.text.slice(optionsSpecifierPrefix.length),
          symbol: element.propertyName?.text ?? element.name.text,
        });
      }
    }
  }
  return imported;
}

function readParam(
  parameter: ts.ParameterDeclaration,
  source: ts.SourceFile,
  importedOptions: Map<string, OptionIdentity>,
): ParamInfo {
  const optional = parameter.questionToken !== undefined || parameter.initializer !== undefined;
  const typeNode = parameter.type;
  if (!typeNode) {
    return { optional, typeText: '', optionsType: null, isPrimitive: false };
  }
  const typeText = typeNode.getText(source).replaceAll(/\s+/gu, ' ').trim();
  const identity =
    ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)
      ? (importedOptions.get(typeNode.typeName.text) ?? null)
      : null;
  const optionsType = identity ? `${identity.module}#${identity.symbol}` : null;
  return { optional, typeText, optionsType, isPrimitive: isPrimitiveType(typeNode) };
}

function exportedComponents(filePath: string): Map<string, ComponentExport> {
  const text = readFileSync(filePath, 'utf-8');
  const source = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const importedOptions = optionsImports(source);
  const exports = new Map<string, ComponentExport>();

  const record = (
    name: string,
    node: ts.Node,
    parameters: ts.NodeArray<ts.ParameterDeclaration>,
  ) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    const second = parameters[1];
    exports.set(name, {
      name,
      line: line + 1,
      paramCount: parameters.length,
      secondParam: second ? readParam(second, source, importedOptions) : null,
    });
  };

  for (const statement of source.statements) {
    if (!isExported(statement)) {
      continue;
    }
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      record(statement.name.text, statement, statement.parameters);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) {
          continue;
        }
        const init = declaration.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          record(declaration.name.text, declaration, init.parameters);
        } else {
          const { line } = source.getLineAndCharacterOfPosition(declaration.getStart(source));
          exports.set(declaration.name.text, {
            name: declaration.name.text,
            line: line + 1,
            paramCount: 0,
            secondParam: null,
          });
        }
      }
    }
  }
  return exports;
}

function exportedOptionTypes(uiDir: string): Set<string> {
  const files = [
    path.join(uiDir, 'options.ts'),
    ...readdirSync(uiDir)
      .filter((name) => name.endsWith('-options.ts'))
      .map((name) => path.join(uiDir, name)),
  ];
  const names = new Set<string>();
  for (const filePath of files) {
    const text = readFileSync(filePath, 'utf-8');
    const source = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (
        isExported(statement) &&
        (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement))
      ) {
        names.add(`${path.basename(filePath, '.ts')}#${statement.name.text}`);
      }
    }
  }
  return names;
}

function componentFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && entry.name.endsWith('.ts') && !/\.(?:test|spec)\.ts$/u.test(entry.name),
    )
    .map((entry) => entry.name)
    .toSorted();
}

function compareShared(
  name: string,
  webFile: string,
  nativeFile: string,
  web: ComponentExport,
  native: ComponentExport,
  declaredOptions: Set<string>,
): Finding[] {
  const findings: Finding[] = [];
  if (web.paramCount !== native.paramCount) {
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` takes ${web.paramCount} parameters on web and ${native.paramCount} on native.`,
      fix: `Give \`${name}\` the same parameter list on both hosts, backed by a shared type from \`${optionsSpecifier}\`.`,
    });
    return findings;
  }
  const webParam = web.secondParam;
  const nativeParam = native.secondParam;
  if (webParam === null && nativeParam === null) {
    return findings;
  }
  if (webParam === null || nativeParam === null) {
    const missingFile = webParam === null ? webFile : nativeFile;
    const line = webParam === null ? web.line : native.line;
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: missingFile,
      line,
      problem: `\`${name}\` takes different parameters on web and native.`,
      fix: `Give \`${name}\` the same second parameter on both hosts, backed by a shared type from \`${optionsSpecifier}\`.`,
    });
    return findings;
  }
  if (webParam.optional !== nativeParam.optional) {
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` has optional options on one host and required options on the other.`,
      fix: `Make the second parameter of \`${name}\` match on both web and native.`,
    });
  }
  if (webParam.isPrimitive && nativeParam.isPrimitive) {
    if (webParam.typeText !== nativeParam.typeText) {
      findings.push({
        id: 'design-system/options-type-mismatch',
        file: nativeFile,
        line: native.line,
        problem: `\`${name}\` accepts \`${webParam.typeText}\` on web and \`${nativeParam.typeText}\` on native.`,
        fix: `Align the parameter type of \`${name}\` across \`${webFile}\` and \`${nativeFile}\`.`,
      });
    }
    return findings;
  }
  if (webParam.optionsType === null || !declaredOptions.has(webParam.optionsType)) {
    findings.push({
      id: 'design-system/unshared-options',
      file: webFile,
      line: web.line,
      problem: `\`${name}\` does not type its options with a shared type from \`${optionsSpecifier}\`.`,
      fix: `Declare the options type in its owning \`${optionsSpecifier}\` module and import it directly in both adapters.`,
    });
  }
  if (nativeParam.optionsType === null || !declaredOptions.has(nativeParam.optionsType)) {
    findings.push({
      id: 'design-system/unshared-options',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` does not type its options with a shared type from \`${optionsSpecifier}\`.`,
      fix: `Declare the options type in its owning \`${optionsSpecifier}\` module and import it directly in both adapters.`,
    });
  }
  if (
    webParam.optionsType !== null &&
    nativeParam.optionsType !== null &&
    webParam.optionsType !== nativeParam.optionsType
  ) {
    findings.push({
      id: 'design-system/options-type-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` uses \`${webParam.optionsType}\` on web and \`${nativeParam.optionsType}\` on native.`,
      fix: `Use the same exported type from the same owning \`${optionsSpecifier}\` module on both hosts.`,
    });
  }
  return findings;
}

/** Checks design-system adapter parity and shared option contracts under `root`. */
export function checkParity(root: string): Finding[] {
  const designSystemDir = path.join(root, 'packages/design-system/ui');
  if (!existsSync(designSystemDir)) {
    return [];
  }
  const findings: Finding[] = [];
  for (const entry of [webDir, nativeDir, optionsFile]) {
    if (!existsSync(path.join(root, entry))) {
      findings.push({
        id: 'design-system/missing-file',
        file: entry,
        problem: `\`${entry}\` is missing.`,
        fix: `Keep \`${webDir}/\`, \`${nativeDir}/\` and \`${optionsFile}\` in \`packages/design-system/ui/\`.`,
      });
    }
  }
  if (findings.length > 0) {
    return findings;
  }

  const webFiles = new Set(componentFiles(path.join(root, webDir)));
  const nativeFiles = new Set(componentFiles(path.join(root, nativeDir)));
  const declaredOptions = exportedOptionTypes(path.join(root, 'packages/design-system/ui'));

  for (const file of webFiles) {
    if (webOnlyFiles.has(file)) {
      continue;
    }
    const webRel = `${webDir}/${file}`;
    const nativeRel = `${nativeDir}/${file}`;
    if (!nativeFiles.has(file)) {
      findings.push({
        id: 'design-system/missing-native-file',
        file: webRel,
        problem: `\`${webRel}\` has no native counterpart at \`${nativeRel}\`.`,
        fix: `Add \`${nativeRel}\` implementing the same shared exports with types from their owning \`${optionsSpecifier}\` modules.`,
      });
      continue;
    }
    const webExports = exportedComponents(path.join(root, webRel));
    const nativeExports = exportedComponents(path.join(root, nativeRel));
    for (const [name, web] of webExports) {
      if (webOnlyExports.has(name)) {
        continue;
      }
      const native = nativeExports.get(name);
      if (!native) {
        findings.push({
          id: 'design-system/missing-native-export',
          file: webRel,
          line: web.line,
          problem: `\`${name}\` is exported from \`${webRel}\` with no native counterpart in \`${nativeRel}\`.`,
          fix: `Export \`${name}\` from \`${nativeRel}\` with the same type from its owning \`${optionsSpecifier}\` module.`,
        });
        continue;
      }
      findings.push(...compareShared(name, webRel, nativeRel, web, native, declaredOptions));
    }
    for (const [name, native] of nativeExports) {
      if (nativeOnlyExports.has(name) || webExports.has(name)) {
        continue;
      }
      findings.push({
        id: 'design-system/missing-web-export',
        file: nativeRel,
        line: native.line,
        problem: `\`${name}\` is exported from \`${nativeRel}\` with no web counterpart in \`${webRel}\`.`,
        fix: `Export \`${name}\` from \`${webRel}\`, or document it as native-only in \`tools/design-system/parity.ts\`.`,
      });
    }
  }

  for (const file of nativeFiles) {
    if (nativeOnlyFiles.has(file) || webFiles.has(file)) {
      continue;
    }
    const nativeRel = `${nativeDir}/${file}`;
    findings.push({
      id: 'design-system/missing-web-file',
      file: nativeRel,
      problem: `\`${nativeRel}\` has no web counterpart at \`${webDir}/${file}\`.`,
      fix: `Add \`${webDir}/${file}\`, or document \`${file}\` as native-only in \`tools/design-system/parity.ts\`.`,
    });
  }

  return findings;
}
