/**
 * Focused/skipped Bun test enforcement.
 *
 * Blocks committed `.only` and `.skip` calls in test files so the repository's
 * test target cannot silently omit behavior.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const rootDir = process.env.FOND_ENFORCE_ROOT
  ? join(process.cwd(), process.env.FOND_ENFORCE_ROOT)
  : process.cwd();
const relevantExtensions = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const isTestFile = (fileName) => /\.(test|spec)\.[^.]+$/.test(fileName);

const collectTestFiles = (currentPath, output) => {
  let entries;

  try {
    entries = readdirSync(currentPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const absolutePath = join(currentPath, entry.name);

    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === "build" ||
        entry.name === ".nx"
      ) {
        continue;
      }

      collectTestFiles(absolutePath, output);
      continue;
    }

    const extension = entry.name.slice(entry.name.lastIndexOf("."));

    if (relevantExtensions.has(extension) && isTestFile(entry.name)) {
      output.push(absolutePath);
    }
  }
};

const testFiles = [];
collectTestFiles(join(rootDir, "apps"), testFiles);
collectTestFiles(join(rootDir, "packages"), testFiles);

const bannedBaseNames = new Set(["describe", "it", "test"]);
const bannedProperties = new Set(["only", "skip"]);
const violations = [];

const getLineAndColumn = (sourceFile, node) => {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  return `${line + 1}:${character + 1}`;
};

const propertyName = (name) => {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) {
    return name.text;
  }
  return null;
};

const expressionName = (expression) => (ts.isIdentifier(expression) ? expression.text : null);

for (const filePath of testFiles) {
  const sourceText = readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const baseName = expressionName(node.expression.expression);
      const property = propertyName(node.expression.name);

      if (baseName && bannedBaseNames.has(baseName) && property && bannedProperties.has(property)) {
        violations.push({
          filePath: relative(rootDir, filePath),
          location: getLineAndColumn(sourceFile, node),
          message: `${baseName}.${property} is forbidden in committed tests.`,
        });
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
}

if (violations.length > 0) {
  console.error("Focused/skipped test enforcement failed:");

  for (const violation of violations.sort((left, right) =>
    `${left.filePath}:${left.location}`.localeCompare(`${right.filePath}:${right.location}`),
  )) {
    console.error(`- ${violation.filePath}:${violation.location} ${violation.message}`);
  }

  process.exit(1);
}
