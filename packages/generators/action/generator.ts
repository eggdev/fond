import { generateFiles, joinPathFragments, names, readJson, type Tree } from "@nx/devkit";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface ActionGeneratorSchema {
  readonly domain: string;
  readonly kind?: "atomic" | "orchestrator" | "reactive";
  readonly name: string;
  readonly transactional?: boolean;
  readonly visibility?: "internal" | "public";
}

const generatorDir = dirname(fileURLToPath(import.meta.url));

export const actionGenerator = async (tree: Tree, schema: ActionGeneratorSchema): Promise<void> => {
  const domainNames = names(schema.domain);
  const actionNames = names(schema.name);
  const domainName = domainNames.fileName;
  const actionFileName = actionNames.fileName;
  const domainRoot = joinPathFragments("packages", domainName);
  const packageJsonPath = joinPathFragments(domainRoot, "package.json");

  if (!tree.exists(packageJsonPath)) {
    throw new Error(`Bounded-context package "${domainName}" does not exist.`);
  }

  const packageJson = readJson(tree, packageJsonPath) as { nx?: { tags?: readonly string[] } };

  if (!packageJson.nx?.tags?.includes("kind:domain")) {
    throw new Error(`Package "${domainName}" is not tagged as a domain package.`);
  }

  const actionPath = joinPathFragments(domainRoot, "actions", `${actionFileName}.ts`);

  if (tree.exists(actionPath)) {
    throw new Error(`Action "${actionFileName}" already exists in package "${domainName}".`);
  }

  generateFiles(tree, joinPathFragments(generatorDir, "files"), domainRoot, {
    tmpl: "",
    actionConstantName: actionNames.propertyName,
    actionFileName,
    actionName: `${domainName}.${actionFileName.replace(/-/g, ".")}`,
    contractClassName: `${actionNames.className}Result`,
    domain: domainName,
    kind: schema.kind ?? "atomic",
    transactional: schema.transactional ?? false,
    visibility: schema.visibility ?? "public",
  });
};

export default actionGenerator;
