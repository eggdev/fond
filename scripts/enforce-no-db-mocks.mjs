/**
 * Database mock smell detection — EGG-97
 *
 * Catches obvious mocks of database/Postgres behavior in test files.
 * Fond's database governance (docs/development/database.md) requires real
 * Postgres for database behavior tests: do not mock SQL semantics,
 * constraints, joins, transactions, locking, or migration application.
 *
 * This script is NOT exhaustive. It catches the most common mock patterns
 * (vi.mock, jest.mock, bun.mock, spyOn) targeting database drivers, Drizzle,
 * and the @repo/database seam. Creative indirect mocking will not be caught.
 *
 * Per approval: mocking @repo/database is also blocked. Pure mapper tests
 * should pass plain data/fakes, not mock the DB seam.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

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

/**
 * Patterns that indicate mocking of database behavior.
 *
 * Each pattern has a regex and a human-readable description. The regex is
 * applied per-line for simplicity and debuggability. Multi-line mock calls
 * are caught by matching the opening line (which contains the mock target).
 */
const mockPatterns = [
  {
    regex: /\b(?:vi|jest|bun)\.mock\(\s*["'](?:postgres|pg|pg-pool|pg-native)/,
    description: "mocks a raw Postgres driver",
  },
  {
    regex: /\b(?:vi|jest|bun)\.mock\(\s*["']drizzle-orm/,
    description: "mocks Drizzle ORM",
  },
  {
    regex: /\b(?:vi|jest|bun)\.mock\(\s*["']@repo\/database(?:\/[^"']*)?/,
    description: "mocks the @repo/database seam",
  },
  {
    regex: /\bmock\.module\(\s*["']@repo\/database(?:\/[^"']*)?/,
    description: "mocks the @repo/database seam",
  },
  {
    regex: /\b(?:vi|jest|bun)\.mock\(\s*["']@neondatabase\//,
    description: "mocks a hosted database client",
  },
  {
    regex: /\b(?:vi|jest|bun)\.mock\(\s*["']@supabase\/postgrest/,
    description: "mocks a hosted database client",
  },
  {
    regex: /\bspyOn\(\s*(?:postgres|pg|drizzle|database)\b/,
    description: "spies on a database object (first argument is a DB module/variable)",
  },
];

const violations = [];

for (const filePath of testFiles) {
  const sourceText = readFileSync(filePath, "utf8");
  const lines = sourceText.split("\n");

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];

    for (const pattern of mockPatterns) {
      if (pattern.regex.test(line)) {
        violations.push({
          filePath: relative(rootDir, filePath),
          line: lineIndex + 1,
          message: `Test ${pattern.description}. Use real Postgres instead. (see docs/development/database.md)`,
        });
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Database mock smell detection failed:");

  for (const violation of violations.sort((left, right) =>
    `${left.filePath}:${left.line}`.localeCompare(`${right.filePath}:${right.line}`),
  )) {
    console.error(`- ${violation.filePath}:${violation.line} ${violation.message}`);
  }

  process.exit(1);
}
