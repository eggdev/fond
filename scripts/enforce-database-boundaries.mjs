/**
 * Database boundary enforcement — EGG-97
 *
 * Blocks direct database driver/client imports outside packages/database/.
 * Also blocks @repo/database imports outside packages/database so app/domain
 * code cannot bypass the approved action/persistence seams.
 * Fond's database governance (docs/development/database.md) keeps direct
 * database access isolated to the database package.
 *
 * Scope: Postgres-stack drivers and Drizzle driver adapters. Does not attempt
 * to ban every possible database library — only the obvious direct-connection
 * escapes that undermine the database seam.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";

const rootDir = process.env.FOND_ENFORCE_ROOT
  ? join(process.cwd(), process.env.FOND_ENFORCE_ROOT)
  : process.cwd();
const databasePackageRoot = join(rootDir, "packages", "database");

const blockedImports = new Set([
  // Raw Postgres drivers
  "postgres",
  "pg",
  "pg-pool",
  "pg-native",

  // Drizzle driver adapters (direct connection constructors)
  "drizzle-orm/postgres-js",
  "drizzle-orm/node-postgres",
  "drizzle-orm/pg-core",

  // Hosted DB client libraries that bypass the seam
  "@neondatabase/serverless",
  "@supabase/postgrest-js",

  // Internal database package: only packages/database may import this directly.
  "@repo/database",
]);

/**
 * Some blocked packages use deep imports. Match if the import starts with
 * a blocked prefix followed by nothing or a `/`.
 */
const isBlockedImport = (importText) => {
  if (blockedImports.has(importText)) {
    return true;
  }

  for (const blocked of blockedImports) {
    if (importText.startsWith(blocked + "/")) {
      return true;
    }
  }

  return false;
};

const relevantExtensions = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);

const collectFiles = (currentPath, output) => {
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

      collectFiles(absolutePath, output);
      continue;
    }

    const extension = entry.name.slice(entry.name.lastIndexOf("."));

    if (relevantExtensions.has(extension)) {
      output.push(absolutePath);
    }
  }
};

const sourceFiles = [];
collectFiles(join(rootDir, "apps"), sourceFiles);
collectFiles(join(rootDir, "packages"), sourceFiles);

const isInsideDatabasePackage = (filePath) => filePath.startsWith(databasePackageRoot + sep);

const isTestFile = (filePath) => /\.(test|spec)\.[^.]+$/.test(filePath);

const relativeFilePath = (filePath) => relative(rootDir, filePath);

const isInsidePackage = (filePath, packageName) =>
  relativeFilePath(filePath).startsWith(join("packages", packageName) + sep);

const isInsidePackageSubpath = (filePath, packageName, subpath) =>
  relativeFilePath(filePath).startsWith(join("packages", packageName, subpath) + sep);

const isAllowedImport = (importText, allowedImports) => {
  for (const allowedImport of allowedImports) {
    const isPrefix = allowedImport.endsWith("/");
    if (importText === allowedImport || (isPrefix && importText.startsWith(allowedImport))) {
      return true;
    }
  }

  return false;
};

const approvedDomainDatabaseConsumers = new Map([
  [
    "setup",
    new Set([
      "@repo/database/client",
      "@repo/database/queries/bootstrap-local-setup",
      "@repo/database/queries/setup-status",
    ]),
  ],
]);

const isApprovedPackagePersistenceImport = (filePath, packageName, importText) =>
  isInsidePackageSubpath(filePath, packageName, "persistence") &&
  isAllowedImport(importText, new Set(["@repo/database/client", "@repo/database/queries/"]));

const isApprovedDomainDatabaseImport = (filePath, importText) => {
  if (
    isApprovedPackagePersistenceImport(filePath, "pantry", importText) ||
    isApprovedPackagePersistenceImport(filePath, "recipes", importText)
  ) {
    return true;
  }

  for (const [packageName, allowedImports] of approvedDomainDatabaseConsumers) {
    if (!isInsidePackage(filePath, packageName)) {
      continue;
    }

    if (isAllowedImport(importText, allowedImports)) {
      return true;
    }
  }

  return false;
};

const isApprovedApiLocalSessionResolverImport = (filePath, importText) => {
  const path = relativeFilePath(filePath);

  return (
    path === join("apps", "api", "src", "main.ts") &&
    (importText === "@repo/database/client" ||
      importText === "@repo/database/queries/find-active-local-session")
  );
};

const isAllowedDatabasePackageImport = (filePath, importText) => {
  if (!importText?.startsWith("@repo/database/")) {
    return false;
  }

  if (
    isApprovedDomainDatabaseImport(filePath, importText) ||
    isApprovedApiLocalSessionResolverImport(filePath, importText)
  ) {
    return true;
  }

  return isTestFile(filePath) && importText.startsWith("@repo/database/testing/");
};

const getLineAndColumn = (sourceFile, node) => {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  return `${line + 1}:${character + 1}`;
};

const violations = [];

const getImportText = (specifier) => {
  if (!specifier) {
    return null;
  }

  return ts.isStringLiteralLike(specifier) ? specifier.text : null;
};

for (const filePath of sourceFiles) {
  if (isInsideDatabasePackage(filePath)) {
    continue;
  }

  const sourceText = readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const checkImport = (node, importText) => {
    if (!importText || !isBlockedImport(importText)) {
      return;
    }

    if (isAllowedDatabasePackageImport(filePath, importText)) {
      return;
    }

    violations.push({
      filePath: relative(rootDir, filePath),
      location: getLineAndColumn(sourceFile, node),
      message: `Direct import of "${importText}" is forbidden outside packages/database/. Route database access through the approved action/persistence seam instead. (see docs/development/database.md)`,
    });
  };

  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      checkImport(node, getImportText(node.moduleSpecifier));
    }

    // require("postgres")
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "require" &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      checkImport(node, node.arguments[0].text);
    }

    // Dynamic import("postgres")
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      checkImport(node, node.arguments[0].text);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
}

if (violations.length > 0) {
  console.error("Database boundary enforcement failed:");

  for (const violation of violations.sort((left, right) =>
    `${left.filePath}:${left.location}`.localeCompare(`${right.filePath}:${right.location}`),
  )) {
    console.error(`- ${violation.filePath}:${violation.location} ${violation.message}`);
  }

  process.exit(1);
}
