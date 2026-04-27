import { generateFiles, joinPathFragments, names, updateJson, type Tree } from "@nx/devkit";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface BoundedContextGeneratorSchema {
  readonly name: string;
}

const generatorDir = dirname(fileURLToPath(import.meta.url));

const sortRecordKeys = <Value>(record: Record<string, Value>): Record<string, Value> =>
  Object.fromEntries(Object.entries(record).sort(([left], [right]) => left.localeCompare(right)));

export const boundedContextGenerator = async (
  tree: Tree,
  schema: BoundedContextGeneratorSchema,
): Promise<void> => {
  const packageNames = names(schema.name);
  const packageName = packageNames.fileName;
  const projectRoot = joinPathFragments("packages", packageName);

  if (tree.exists(joinPathFragments(projectRoot, "package.json"))) {
    throw new Error(`Bounded-context package "${packageName}" already exists.`);
  }

  generateFiles(tree, joinPathFragments(generatorDir, "files"), projectRoot, {
    tmpl: "",
    packageName,
    packageClassName: packageNames.className,
  });

  updateJson(tree, "tsconfig.json", (json) => {
    const compilerOptions =
      "compilerOptions" in json && typeof json.compilerOptions === "object" && json.compilerOptions
        ? json.compilerOptions
        : {};
    const existingPaths =
      "paths" in compilerOptions &&
      typeof compilerOptions.paths === "object" &&
      compilerOptions.paths
        ? compilerOptions.paths
        : {};

    return {
      ...json,
      compilerOptions: {
        ...compilerOptions,
        paths: sortRecordKeys({
          ...existingPaths,
          [`@repo/${packageName}/*`]: [`packages/${packageName}/*`],
        }),
      },
    };
  });
};

export default boundedContextGenerator;
