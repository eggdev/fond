import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";

const rootDir = process.env.FOND_ENFORCE_ROOT
  ? join(process.cwd(), process.env.FOND_ENFORCE_ROOT)
  : process.cwd();
const projectRoots = [];

const isProjectFile = (entryName) => entryName === "package.json" || entryName === "tsconfig.json";

const loadJson = (filePath) => JSON.parse(readFileSync(filePath, "utf8"));

const findProjects = (baseDir) => {
  const entries = readdirSync(baseDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const absolutePath = join(baseDir, entry.name);
    const children = new Set(readdirSync(absolutePath));

    if (children.has("package.json")) {
      const manifest = loadJson(join(absolutePath, "package.json"));
      const tags = manifest.nx?.tags ?? [];
      const kind = tags.find((tag) => tag.startsWith("kind:"))?.slice(5);

      if (manifest.name && kind) {
        projectRoots.push({
          name: manifest.name,
          root: absolutePath,
          kind,
          tags,
        });
      }
    }
  }
};

findProjects(join(rootDir, "apps"));
findProjects(join(rootDir, "packages"));

const projectByName = new Map(projectRoots.map((project) => [project.name, project]));

const relevantExtensions = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);

const isTestFile = (filePath) => /\.test\.[^.]+$/.test(filePath) || /\.spec\.[^.]+$/.test(filePath);

const collectFiles = (currentPath, output) => {
  const entries = readdirSync(currentPath, { withFileTypes: true });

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

    if (relevantExtensions.has(extension) && !isProjectFile(entry.name)) {
      output.push(absolutePath);
    }
  }
};

const sourceFiles = [];
collectFiles(join(rootDir, "apps"), sourceFiles);
collectFiles(join(rootDir, "packages"), sourceFiles);

const getOwningProject = (filePath) =>
  projectRoots.find((project) => filePath.startsWith(project.root + sep));

const allowKindsInSource = {
  runtime: new Set(["runtime"]),
  "client-runtime": new Set(["runtime", "client-runtime", "capability", "domain"]),
  capability: new Set(["runtime", "capability"]),
  domain: new Set(["runtime", "capability", "domain"]),
  ui: new Set(["runtime", "client-runtime", "capability", "domain", "ui"]),
  app: new Set(["runtime", "client-runtime", "capability", "domain", "ui"]),
  testing: new Set(["runtime", "capability", "domain", "ui"]),
  config: new Set(["config"]),
};

const allowKindsInTests = {
  runtime: new Set(["runtime", "testing"]),
  "client-runtime": new Set(["runtime", "client-runtime", "capability", "domain", "testing"]),
  capability: new Set(["runtime", "capability", "testing"]),
  domain: new Set(["runtime", "capability", "domain", "testing"]),
  ui: new Set(["runtime", "client-runtime", "capability", "domain", "ui", "testing"]),
  app: new Set(["runtime", "client-runtime", "capability", "domain", "ui", "app", "testing"]),
  testing: new Set(["runtime", "client-runtime", "capability", "domain", "ui", "app", "testing"]),
  config: new Set(["config"]),
};

const getLineAndColumn = (sourceFile, node) => {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  return `${line + 1}:${character + 1}`;
};

const violations = [];

const reportViolation = (filePath, sourceFile, node, message) => {
  violations.push({
    filePath: relative(rootDir, filePath),
    location: getLineAndColumn(sourceFile, node),
    message,
  });
};

const getImportText = (specifier) => {
  if (!specifier) {
    return null;
  }

  return ts.isStringLiteralLike(specifier) ? specifier.text : null;
};

const getTargetProject = (importText) => {
  const match = /^@repo\/([^/]+)(?:\/(.*))?$/.exec(importText);

  if (!match) {
    return null;
  }

  const targetName = `@repo/${match[1]}`;
  return {
    project: projectByName.get(targetName) ?? null,
    packageName: targetName,
    subpath: match[2] ?? null,
  };
};

const isAllowedDependency = (sourceProject, targetProject, inTestFile) => {
  if (sourceProject.name === targetProject.name) {
    return true;
  }

  if (sourceProject.kind === "runtime" && targetProject.tags.includes("capability:auth")) {
    return true;
  }

  const allowedKinds = inTestFile
    ? allowKindsInTests[sourceProject.kind]
    : allowKindsInSource[sourceProject.kind];

  return allowedKinds?.has(targetProject.kind) ?? false;
};

for (const filePath of sourceFiles) {
  const sourceProject = getOwningProject(filePath);

  if (!sourceProject) {
    continue;
  }

  const inTestFile = isTestFile(filePath);
  const sourceText = readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const inspectImport = (node, importText) => {
    if (!importText) {
      return;
    }

    if (importText.startsWith(".")) {
      reportViolation(
        filePath,
        sourceFile,
        node,
        "Relative imports are forbidden. Use @repo/* package aliases or the app-local @/* alias.",
      );
      return;
    }

    if (importText.startsWith("@/") && sourceProject.kind !== "app") {
      reportViolation(
        filePath,
        sourceFile,
        node,
        "The @/* alias is reserved for app-local imports.",
      );
      return;
    }

    const target = getTargetProject(importText);

    if (!target) {
      return;
    }

    if (!target.subpath) {
      reportViolation(
        filePath,
        sourceFile,
        node,
        "Package-root imports are forbidden. Import a direct public file or subpath instead.",
      );
    }

    if (target.packageName === "@repo/testing" && !inTestFile) {
      reportViolation(
        filePath,
        sourceFile,
        node,
        "@repo/testing is test-only and may not be imported from source files.",
      );
    }

    if (!target.project) {
      return;
    }

    if (sourceProject.kind === "app" && sourceProject.name === target.project.name) {
      reportViolation(
        filePath,
        sourceFile,
        node,
        `Use the app-local @/* alias for imports inside ${sourceProject.name}.`,
      );
    }

    if (!isAllowedDependency(sourceProject, target.project, inTestFile)) {
      reportViolation(
        filePath,
        sourceFile,
        node,
        `Dependency from ${sourceProject.kind} to ${target.project.kind} is forbidden by the package-kind matrix.`,
      );
    }
  };

  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      inspectImport(node, getImportText(node.moduleSpecifier));
    }

    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "require" &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      inspectImport(node, node.arguments[0].text);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
}

if (violations.length > 0) {
  console.error("Package-boundary enforcement failed:");

  for (const violation of violations.sort((left, right) =>
    `${left.filePath}:${left.location}`.localeCompare(`${right.filePath}:${right.location}`),
  )) {
    console.error(`- ${violation.filePath}:${violation.location} ${violation.message}`);
  }

  process.exit(1);
}
