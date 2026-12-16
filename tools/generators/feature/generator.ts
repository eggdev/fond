import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { generateFiles, names, readJson } from '@nx/devkit';
import * as Apps from '@tools/apps';
import * as Home from '@tools/generators/feature/home.ts';
import * as GatesTs from '@tools/generators/shared/gates.ts';
import * as RegistryTs from '@tools/generators/shared/registry.ts';
import * as WorkspaceTs from '@tools/generators/shared/workspace.ts';
import * as Journeys from '@tools/journeys/journeys';
import ts from 'typescript';

const destinations = /^(?:export )?const destinations(?:\s*:[^=]+)?\s*=\s*\[/mu;

/** Launch with the Debug bundle URL and actor arguments, then use the starter's navigation. */
function journeyEntry(tree: Tree, apps: ReadonlyArray<string>, feature: string) {
  const hosts = apps.map((app) => tree.read(`${app}/src/app.ts`, 'utf-8') ?? '');
  if (hosts.length > 0 && hosts.every((app) => app.includes('// kickoffHome'))) {
    return { entry: '/', viaLink: false };
  }
  const viaLink = hosts.length > 0 && hosts.every((app) => destinations.test(app));
  return { entry: viaLink ? '/' : `/${feature}`, viaLink };
}

export type FeatureOptions = { readonly name: string };

/**
 * Registers separate web and native evidence for the same data journey. A project without the config is skipped.
 */
function addJourneyFlow(tree: Tree, id: string, directory: string, hasNative: boolean) {
  const source = tree.read(Journeys.verificationFile, 'utf-8');
  if (source === null) {
    return;
  }
  const config = JSON.parse(source);
  config.flows = {
    ...config.flows,
    [id]: {
      platform: 'web',
      paths: [`${directory}/**`],
      role: 'the dev actor in one browser context, against the dev servers',
      ownsStack: true,
      timeoutSeconds: 300,
      artifactPaths: ['test-results/journeys', 'test-results/visual'],
      commands: [Journeys.journeyCommand(id)],
    },
  };
  if (hasNative) {
    config.flows[`${id}-native`] = {
      platform: 'native',
      role: 'the dev actor on the opened pool device',
      paths: [`${directory}/**`],
      ownsStack: true,
      timeoutSeconds: 600,
      artifactPaths: ['test-results/journeys/native', 'test-results/native'],
      commands: Journeys.nativeJourneyCommands(id),
    };
  }
  tree.write(Journeys.verificationFile, `${JSON.stringify(config, null, 2)}\n`);
}

/** Reject a route key or URL collision before the generator writes any file. */
function featureRoutes(tree: Tree, name: ReturnType<typeof names>) {
  const file = 'packages/application/ui/routes.ts';
  const source = tree.read(file, 'utf-8');
  if (source === null || !source.includes('Route.union({')) {
    throw new Error(`${file} needs the shared Route.union before generating a feature.`);
  }
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  let routes: ts.ObjectLiteralExpression | undefined;
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.expression.getText(parsed) === 'Route.union') {
      const [first] = node.arguments;
      if (first && ts.isObjectLiteralExpression(first)) {
        routes = first;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  if (!routes) {
    throw new Error(`${file} needs an explicit Route.union object before generating a feature.`);
  }
  for (const route of routes.properties) {
    const key =
      route.name && (ts.isIdentifier(route.name) || ts.isStringLiteral(route.name))
        ? route.name.text
        : undefined;
    if (!key) {
      throw new Error(`${file} needs explicit route keys before generating a feature.`);
    }
    if (key === name.className) {
      throw new Error(
        `${file}: route ${name.className} already exists. Choose another feature name.`,
      );
    }
    if (ts.isPropertyAssignment(route) && ts.isCallExpression(route.initializer)) {
      const [url] = route.initializer.arguments;
      if (url && ts.isStringLiteral(url) && url.text === `/${name.fileName}`) {
        throw new Error(
          `${file}: route /${name.fileName} already exists. Choose another feature name.`,
        );
      }
    }
  }
  return { file, source };
}

/**
 * Writes a feature with its gate, platform views and a
 * draft journey, then registers it: a primitive, the gate in the `one-gate`
 * lint options, a route in the client app, and the journey as a verify flow.
 */
export function addFeature(tree: Tree, options: FeatureOptions) {
  const name = names(options.name);
  const directory = `features/${name.fileName}`;
  const routes = featureRoutes(tree, name);
  const apps = WorkspaceTs.clientAppDirectories(tree);
  const hasNative = apps.some((app) => Apps.isNativeApp(readJson(tree, `${app}/package.json`)));
  const title = name.fileName.replaceAll('-', ' ');
  WorkspaceTs.writeProject(tree, {
    directory,
    name: `@features/${name.fileName}`,
    tag: 'type:feature',
    native: hasNative,
    // The screen is made of the components of the design system.
    dependencies: {
      '@repo/design-system': 'workspace:*',
      '@repo/application': 'workspace:*',
      effect: WorkspaceTs.versionOf(tree, 'effect'),
      ...(hasNative
        ? { '@effect/ui-native': WorkspaceTs.versionOf(tree, '@effect/ui-native') }
        : {}),
    },
    // The journey imports the accessibility check from @repo/journeys.
    devDependencies: {
      '@repo/journeys': 'workspace:*',
      ...(hasNative
        ? Object.fromEntries(
            ['vitest', 'flow-remove-types', 'sucrase'].map((dependency) => [
              dependency,
              WorkspaceTs.versionOf(tree, dependency),
            ]),
          )
        : {}),
    },
    references: ['../../packages/design-system', '../../packages/application'],
  });
  const substitutions = {
    ...journeyEntry(tree, apps, name.fileName),
    ...name,
    title,
    heading: `${title.charAt(0).toUpperCase()}${title.slice(1)}`,
  };
  generateFiles(tree, path.join(import.meta.dirname, 'files'), directory, substitutions);
  if (!hasNative) {
    tree.delete(`${directory}/native/${name.fileName}-screen.ts`);
    tree.delete(`${directory}/native/${name.fileName}-screen.test.ts`);
    tree.delete(`${directory}/vitest.config.ts`);
  }
  WorkspaceTs.addPrimitive(tree, {
    id: `${name.fileName}-feature`,
    group: 'product',
    name: `${substitutions.heading} feature`,
    kind: 'feature',
    summary: `The ${title} screen and its gate.`,
    code: [`${directory}/`],
    docs: ['docs/principles/one-gate-per-feature.md'],
  });
  addJourneyFlow(tree, `${name.fileName}-open`, directory, hasNative);
  tree.write(
    routes.file,
    routes.source.replace(
      'Route.union({',
      `Route.union({\n  ${name.className}: Route.make('/${name.fileName}'),`,
    ),
  );
  for (const app of apps) {
    const appFile = `${app}/src/app.ts`;
    const source = tree.read(appFile, 'utf-8');
    if (source === null || !source.includes('NotFound:')) {
      throw new Error(`${app} needs src/app.ts with a NotFound route before generating a feature.`);
    }
    const platform = Apps.isNativeApp(readJson(tree, `${app}/package.json`)) ? 'native' : 'web';
    const screen = `${name.className}Screen`;
    const imported =
      platform === 'web'
        ? `const ${screen} = Component.lazy('${screen}', async () => { const feature = await import('@features/${name.fileName}/web/${name.fileName}-screen'); return feature.${screen}; });`
        : `import { ${screen} } from '@features/${name.fileName}/native/${name.fileName}-screen';`;
    const call =
      platform === 'web'
        ? `${name.className}: () => ${screen}(h, { props: { records: [] }, fallback: () => skeleton(h, { height: 96 }) }),`
        : `${name.className}: () => ${screen}(s, { props: { records: [] } }),`;
    const lastNotFound = source.lastIndexOf('NotFound:');
    let wired = `${source.slice(0, lastNotFound)}${call}\n${source.slice(lastNotFound)}`;
    if (platform === 'web') {
      wired = wired
        .replace(
          /(function titleFor[\s\S]*?)(NotFound:)/u,
          `$1${name.className}: () => \`${substitutions.heading} · \${appName}\`,\n    $2`,
        )
        .replace(
          /(function sectionFor[\s\S]*?)(NotFound:)/u,
          `$1${name.className}: () => '${substitutions.heading}',\n    $2`,
        );
    }
    // Older hosts may own their navigation. Register only in the starter's destinations array.
    // A native root is already on screen. Only later features need a push from that root.
    const nativeRoot = platform === 'native' && source.includes('// kickoffHome');
    if (!nativeRoot && destinations.test(wired)) {
      wired = RegistryTs.addToArray(
        wired,
        { variable: 'destinations' },
        `{ label: '${substitutions.heading}', href: AppRoute.${name.className}.href() }`,
      );
    }
    wired = Home.registerHome(tree, appFile, platform, wired, call, substitutions.heading);
    // The lazy screen's fallback holds the space of the screen while its code loads.
    const skeletonImport = "import { skeleton } from '@repo/design-system/ui/web/skeleton';";
    const withSkeleton = wired.includes(skeletonImport) ? wired : `${skeletonImport}\n${wired}`;
    tree.write(
      appFile,
      platform === 'web'
        ? withSkeleton.replace('const ', `${imported}\nconst `)
        : `${imported}\n${wired}`,
    );
    WorkspaceTs.addAppDependency(tree, `${app}/package.json`, `@features/${name.fileName}`);
  }
  GatesTs.addGate(
    tree,
    `/${name.fileName}`,
    `${directory}/gate.ts`,
    apps.map((app) => `${app}/src/app.ts`),
  );
}

/** Adds a feature, and returns the step that installs and formats the result. */
export function featureGenerator(tree: Tree, options: FeatureOptions) {
  addFeature(tree, options);
  return WorkspaceTs.afterWrite(tree, true);
}
