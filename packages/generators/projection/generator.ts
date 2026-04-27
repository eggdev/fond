import { generateFiles, joinPathFragments, names, readJson, type Tree } from "@nx/devkit";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface ProjectionGeneratorSchema {
  readonly domain: string;
  readonly name: string;
}

const generatorDir = dirname(fileURLToPath(import.meta.url));

export const projectionGenerator = async (
  tree: Tree,
  schema: ProjectionGeneratorSchema,
): Promise<void> => {
  const domainName = names(schema.domain).fileName;
  const projectionNames = names(schema.name);
  const projectionFileName = projectionNames.fileName;
  const domainRoot = joinPathFragments("packages", domainName);
  const packageJsonPath = joinPathFragments(domainRoot, "package.json");

  if (!tree.exists(packageJsonPath)) {
    throw new Error(`Bounded-context package "${domainName}" does not exist.`);
  }

  const packageJson = readJson(tree, packageJsonPath) as { nx?: { tags?: readonly string[] } };

  if (!packageJson.nx?.tags?.includes("kind:domain")) {
    throw new Error(`Package "${domainName}" is not tagged as a domain package.`);
  }

  const projectionPath = joinPathFragments(domainRoot, "projections", `${projectionFileName}.ts`);

  if (tree.exists(projectionPath)) {
    throw new Error(
      `Projection "${projectionFileName}" already exists in package "${domainName}".`,
    );
  }

  generateFiles(tree, joinPathFragments(generatorDir, "files"), domainRoot, {
    tmpl: "",
    domain: domainName,
    projectionClassName: projectionNames.className,
    projectionConstantName: projectionNames.propertyName,
    projectionFileName,
  });
};

export default projectionGenerator;
