import { generateFiles, joinPathFragments, names, readJson, type Tree } from "@nx/devkit";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface EventGeneratorSchema {
  readonly domain: string;
  readonly name: string;
}

const generatorDir = dirname(fileURLToPath(import.meta.url));

export const eventGenerator = async (tree: Tree, schema: EventGeneratorSchema): Promise<void> => {
  const domainName = names(schema.domain).fileName;
  const eventNames = names(schema.name);
  const eventFileName = eventNames.fileName;
  const domainRoot = joinPathFragments("packages", domainName);
  const packageJsonPath = joinPathFragments(domainRoot, "package.json");

  if (!tree.exists(packageJsonPath)) {
    throw new Error(`Bounded-context package "${domainName}" does not exist.`);
  }

  const packageJson = readJson(tree, packageJsonPath) as { nx?: { tags?: readonly string[] } };

  if (!packageJson.nx?.tags?.includes("kind:domain")) {
    throw new Error(`Package "${domainName}" is not tagged as a domain package.`);
  }

  const eventPath = joinPathFragments(domainRoot, "events", `${eventFileName}.ts`);

  if (tree.exists(eventPath)) {
    throw new Error(`Event "${eventFileName}" already exists in package "${domainName}".`);
  }

  generateFiles(tree, joinPathFragments(generatorDir, "files"), domainRoot, {
    tmpl: "",
    domain: domainName,
    eventClassName: eventNames.className,
    eventConstantName: eventNames.propertyName,
    eventFileName,
    eventName: `${domainName}.${eventFileName.replace(/-/g, ".")}`,
  });
};

export default eventGenerator;
