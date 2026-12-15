import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { generateFiles, names } from '@nx/devkit';
import * as RegistryTs from '@tools/generators/shared/registry.ts';
import * as WorkspaceTs from '@tools/generators/shared/workspace.ts';

export type CommandOptions = {
  readonly package: string;
  readonly name: string;
  /** The record that the command writes, such as `invoice`. Its record must be in the contract. */
  readonly record: string;
  readonly waits: 'local' | 'server';
  readonly access: 'organization' | 'group';
};

/** The contract declaration of a command: what it changes, who runs it and how it is refused. */
function declarationOf(options: CommandOptions, fileName: string, propertyName: string) {
  return [
    '/** Say what the command changes, who may run it and how it can be refused. */',
    `export const ${propertyName} = CommandContract.command('${options.package}/${fileName}', {`,
    "  input: { id: 'string', at: 'now' },",
    `  waits: '${options.waits}',`,
    `  access: '${options.access}',`,
    '  refuses: [],',
    "  tool: 'none',",
    '});',
    '',
  ].join('\n');
}

/** The first version of `runtime/client.ts`: the package's client half, with an empty list of local changes. */
function clientRegistration(packageName: string) {
  const base = names(packageName).propertyName;
  return [
    `import * as Contract from '@repo/${packageName}/contract/${packageName}';`,
    "import * as Define from '@repo/sync/contract/define';",
    '',
    '/** The client half of this package. The client apps list it in `packages`. */',
    `export const ${base}Client = Define.clientPackage(Contract.${base}Contract, []);`,
    '',
  ].join('\n');
}

/** The first version of `runtime/server.server.ts`: the package's server half, with empty lists. */
function serverRegistration(packageName: string) {
  const base = names(packageName).propertyName;
  return [
    `import * as Contract from '@repo/${packageName}/contract/${packageName}';`,
    "import * as ServerPackage from '@repo/sync/service/server-package.server';",
    '',
    '/** The server half of this package. The server app lists it in `packages`. */',
    `export const ${base}Server = ServerPackage.serverPackage(Contract.${base}Contract, { changes: [], jobs: [], routes: [] });`,
    '',
  ].join('\n');
}

/**
 * Declares a command in the package contract, then writes its server half in
 * `commands/<name>.server.ts`. A command that shows at once also gets its
 * local change in `commands/<name>.ts`. Both registrations list it: the local
 * change in `runtime/client.ts`, the server change in `runtime/server.server.ts`.
 */
export function addCommand(tree: Tree, options: CommandOptions) {
  const directory = `packages/${options.package}`;
  const contractFile = `${directory}/contract/${options.package}.ts`;
  const name = names(options.name);
  const record = names(options.record);
  const recordProperty = `${record.propertyName}Record`;
  if (!tree.exists(contractFile)) {
    throw new Error(
      `${contractFile} does not exist. Run \`nx g @tools/generators:package ${options.package} --sections=contract,commands\` first.`,
    );
  }
  let source = tree.read(contractFile, 'utf-8') ?? '';
  if (!RegistryTs.declaresConstant(source, recordProperty)) {
    throw new Error(
      `${contractFile} does not declare \`${recordProperty}\`. Run \`nx g @tools/generators:record ${options.package} ${record.fileName} --group=<group>\` first.`,
    );
  }
  if (RegistryTs.declaresConstant(source, name.propertyName)) {
    throw new Error(
      `${contractFile} already declares \`${name.propertyName}\`. Choose another name.`,
    );
  }
  const taken = [
    `${directory}/commands/${name.fileName}.server.ts`,
    `${directory}/commands/${name.fileName}.ts`,
  ].find((file) => tree.exists(file));
  if (taken) {
    throw new Error(`${taken} already exists. Choose another name.`);
  }

  source = RegistryTs.insertBeforeContract(
    source,
    declarationOf(options, name.fileName, name.propertyName),
  );
  source = RegistryTs.addImport(
    source,
    "import * as CommandContract from '@repo/sync/contract/command';",
  );
  source = RegistryTs.addToArray(source, { property: 'commands' }, name.propertyName);
  tree.write(contractFile, source);

  generateFiles(tree, path.join(import.meta.dirname, 'files'), directory, {
    ...name,
    packageName: options.package,
    access: options.access,
  });
  if (options.waits === 'local') {
    generateFiles(tree, path.join(import.meta.dirname, 'local'), `${directory}/commands`, {
      ...name,
      packageName: options.package,
      recordProperty: record.propertyName,
    });
  }
  WorkspaceTs.addDependencies(
    tree,
    directory,
    { '@repo/sync': 'workspace:*', effect: WorkspaceTs.versionOf(tree, 'effect') },
    ['../sync'],
  );
  WorkspaceTs.ensureFile(
    tree,
    `${directory}/runtime/client.ts`,
    clientRegistration(options.package),
  );
  WorkspaceTs.ensureFile(
    tree,
    `${directory}/runtime/server.server.ts`,
    serverRegistration(options.package),
  );
  if (options.waits === 'local') {
    WorkspaceTs.register(
      tree,
      `${directory}/runtime/client.ts`,
      `import { ${name.propertyName}Local } from '@repo/${options.package}/commands/${name.fileName}';`,
      { callee: 'clientPackage' },
      `${name.propertyName}Local`,
    );
  }
  WorkspaceTs.register(
    tree,
    `${directory}/runtime/server.server.ts`,
    `import { ${name.propertyName}Server } from '@repo/${options.package}/commands/${name.fileName}.server';`,
    { property: 'changes' },
    `${name.propertyName}Server`,
  );
  for (const app of [...WorkspaceTs.clientAppDirectories(tree), 'apps/api']) {
    WorkspaceTs.addAppDependency(tree, `${app}/package.json`, `@repo/${options.package}`);
  }
}

/** Adds a command to a package, and returns the step that installs and formats the result. */
export function commandGenerator(tree: Tree, options: CommandOptions) {
  addCommand(tree, options);
  return WorkspaceTs.afterWrite(tree, true);
}
