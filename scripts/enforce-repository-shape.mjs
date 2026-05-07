import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const rootDir = process.env.FOND_ENFORCE_ROOT
  ? join(process.cwd(), process.env.FOND_ENFORCE_ROOT)
  : process.cwd();
const roots = ["apps", "packages"];
const forbiddenNames = new Set([
  "index.ts",
  "index.tsx",
  "index.mts",
  "index.cts",
  "index.js",
  "index.jsx",
  "index.mjs",
  "index.cjs",
]);

const violations = [];

const visit = (currentPath) => {
  const entries = readdirSync(currentPath, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = join(currentPath, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "build") {
        continue;
      }

      visit(absolutePath);
      continue;
    }

    if (forbiddenNames.has(entry.name)) {
      violations.push(relative(rootDir, absolutePath));
    }
  }
};

for (const root of roots) {
  const absoluteRoot = join(rootDir, root);

  try {
    if (statSync(absoluteRoot).isDirectory()) {
      visit(absoluteRoot);
    }
  } catch {
    // A scaffold may not have both roots yet.
  }
}

if (violations.length > 0) {
  console.error("Barrel exports are forbidden. Rename or remove these files:");

  for (const violation of violations.sort()) {
    console.error(`- ${violation}`);
  }

  process.exit(1);
}
