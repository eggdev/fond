import { generateFiles, joinPathFragments, names, readJson, type Tree } from "@nx/devkit";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { actionGenerator } from "@repo/generators/action/generator";

export interface ApiRouteGeneratorSchema {
  readonly domain: string;
  readonly kind?: "atomic" | "orchestrator" | "reactive";
  readonly method?: "DELETE" | "GET" | "PATCH" | "POST" | "PUT";
  readonly name: string;
  readonly path?: string;
  readonly transactional?: boolean;
  readonly visibility?: "internal" | "public";
}

const generatorDir = dirname(fileURLToPath(import.meta.url));

const renderApiRoutesModule = (
  routeImports: readonly string[],
  routeConstants: readonly string[],
) =>
  [
    'import type { ApiRoute } from "@/contracts/api-route";',
    ...routeImports,
    "",
    `export const apiRoutes: readonly ApiRoute[] = [${routeConstants.join(", ")}];`,
    "",
  ].join("\n");

const createRouteTestPath = (routePath: string): string => {
  const testPath = routePath
    .split("/")
    .map((segment) => {
      const paramMatch = segment.match(/^:([A-Za-z0-9_]+)/);
      return paramMatch ? `${paramMatch[1]}-test` : segment;
    })
    .join("/");

  return testPath.length === 0 ? "/" : testPath;
};

const upsertApiRouteRegistration = (
  tree: Tree,
  routeFileName: string,
  routeConstantName: string,
): void => {
  const routesModulePath = "apps/api/src/routes/routes.ts";
  const importLine = `import { ${routeConstantName} } from "@/routes/${routeFileName}-route";`;

  if (!tree.exists(routesModulePath)) {
    tree.write(routesModulePath, renderApiRoutesModule([importLine], [routeConstantName]));
    return;
  }

  const source = tree.read(routesModulePath, "utf8");

  if (!source) {
    tree.write(routesModulePath, renderApiRoutesModule([importLine], [routeConstantName]));
    return;
  }

  const importMatches = Array.from(
    source.matchAll(/import \{ [^}]+ \} from "@\/routes\/[^"]+";/g),
  ).map((match) => match[0]);
  const imports = new Set(importMatches);
  imports.add(importLine);

  const routesMatch = source.match(/export const apiRoutes: readonly ApiRoute\[] = \[([^\]]*)\];/s);
  const routeConstants = new Set(
    (routesMatch?.[1] ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  );
  routeConstants.add(routeConstantName);

  tree.write(
    routesModulePath,
    renderApiRoutesModule(
      Array.from(imports).sort((left, right) => left.localeCompare(right)),
      Array.from(routeConstants).sort((left, right) => left.localeCompare(right)),
    ),
  );
};

const assertApiApp = (tree: Tree): void => {
  const packageJsonPath = "apps/api/package.json";

  if (!tree.exists(packageJsonPath)) {
    throw new Error('API app "apps/api" does not exist.');
  }

  const packageJson = readJson(tree, packageJsonPath) as {
    nx?: { tags?: readonly string[] };
  };

  if (!packageJson.nx?.tags?.includes("kind:app")) {
    throw new Error('Package "@repo/api" is not tagged as an app.');
  }
};

export const apiRouteGenerator = async (
  tree: Tree,
  schema: ApiRouteGeneratorSchema,
): Promise<void> => {
  const domainName = names(schema.domain).fileName;
  const actionNames = names(schema.name);
  const actionFileName = actionNames.fileName;
  const routeFileName = `${domainName}-${actionFileName}`;
  const routeConstantName = `${domainName}${actionNames.className}Route`;
  const routeQueryConstantName = `${domainName}${actionNames.className}Query`;
  const routePath = schema.path ?? `/${domainName}/${actionFileName}`;
  const routeTestPath = createRouteTestPath(routePath);
  const routeModulePath = joinPathFragments("apps/api/src/routes", `${routeFileName}-route.ts`);
  const domainRoot = joinPathFragments("packages", domainName);

  assertApiApp(tree);

  if (tree.exists(routeModulePath)) {
    throw new Error(`API route module "${routeFileName}-route.ts" already exists.`);
  }

  await actionGenerator(tree, {
    domain: domainName,
    kind: schema.kind,
    name: actionFileName,
    transactional: schema.transactional,
    visibility: schema.visibility,
  });

  generateFiles(tree, joinPathFragments(generatorDir, "files/domain"), domainRoot, {
    tmpl: "",
    actionConstantName: actionNames.propertyName,
    actionFileName,
    actionName: `${domainName}.${actionFileName.replace(/-/g, ".")}`,
    domain: domainName,
    inputClassName: `${actionNames.className}Input`,
    kind: schema.kind ?? "atomic",
    resultClassName: `${actionNames.className}Result`,
    transactional: schema.transactional ?? false,
    visibility: schema.visibility ?? "public",
  });

  generateFiles(tree, joinPathFragments(generatorDir, "files/routes"), "apps/api/src/routes", {
    tmpl: "",
    actionConstantName: actionNames.propertyName,
    actionFileName,
    bodyClassName: `${domainName}${actionNames.className}Body`,
    domain: domainName,
    inputClassName: `${actionNames.className}Input`,
    inputLoaderClassName: `${domainName}${actionNames.className}Input`,
    method: schema.method ?? "GET",
    paramsClassName: `${domainName}${actionNames.className}Params`,
    queryClassName: `${domainName}${actionNames.className}Query`,
    routeConstantName,
    routeFileName,
    routePath,
    routeTestPath,
    routeQueryConstantName,
  });

  upsertApiRouteRegistration(tree, routeFileName, routeConstantName);
};

export default apiRouteGenerator;
