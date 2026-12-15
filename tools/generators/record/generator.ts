import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { generateFiles, logger, names } from '@nx/devkit';
import * as RegistryTs from '@tools/generators/shared/registry.ts';
import * as WorkspaceTs from '@tools/generators/shared/workspace.ts';
import { Option } from 'effect';

export type RecordOptions = {
  readonly package: string;
  readonly name: string;
  /**
   * The sync group of each record: `org`, `user`, or `<kind>:<field>` such as
   * `space:spaceId`. The CLI requires it, so a record never syncs to the whole
   * organization by accident.
   */
  readonly group?: string;
};

/** A parsed `--group`: the group kind, and the record field that holds its ID. */
export type GroupChoice = { readonly kind: string; readonly field: string | null };

/** The organization group: every actor in the organization gets the record. */
const organizationOnly: GroupChoice = { kind: 'org', field: null };

/** Reads `--group`. `org` needs no field; `user` reads `userId`; `<kind>:<field>` names both. */
export function parseGroup(group: string): GroupChoice {
  if (group === 'org') {
    return organizationOnly;
  }
  if (group === 'user') {
    return { kind: 'user', field: 'userId' };
  }
  const match = /^([a-z][a-z-]*):([a-z][A-Za-z0-9]*)$/u.exec(group);
  if (!match || match[1] === 'org') {
    throw new Error(
      `--group=${group} is not a group. Use \`org\`, \`user\`, or \`<kind>:<field>\` such as \`space:spaceId\`.`,
    );
  }
  return {
    kind: Option.getOrThrow(Option.fromUndefinedOr(match[1])),
    field: Option.getOrThrow(Option.fromUndefinedOr(match[2])),
  };
}

/** The values that write the group of a record: its reference, the name to import, and its note. */
function groupValues(choice: GroupChoice) {
  if (choice.field === null) {
    return {
      groupField: '',
      groupKind: 'org',
      groupRef: 'EngineGroups.organizationGroup.ofScope',
      groupImportLine: "import * as EngineGroups from '@repo/sync/contract/engine-groups';",
      groupNote: 'Every actor in the organization gets them.',
    };
  }
  if (choice.kind === 'user') {
    return {
      groupField: choice.field,
      groupKind: 'user',
      groupRef: `EngineGroups.userGroup.by('${choice.field}')`,
      groupImportLine: "import * as EngineGroups from '@repo/sync/contract/engine-groups';",
      groupNote: `Only the user in \`${choice.field}\` gets each one.`,
    };
  }
  return {
    groupField: choice.field,
    groupKind: choice.kind,
    groupRef: `Groups.defineGroup('${choice.kind}').by('${choice.field}')`,
    groupImportLine: "import * as Groups from '@repo/sync/contract/groups';",
    groupNote: `Only actors who load the \`${choice.kind}\` group in \`${choice.field}\` get each one. Use the group of the package that owns \`${choice.kind}\` groups if it exports one.`,
  };
}

/** The group of a record that a caller made without `--group`: the organization, with a notice. */
function chosenGroup(options: RecordOptions): GroupChoice {
  if (options.group === undefined) {
    logger.info(
      `${options.name} syncs to the whole organization. Pass --group to choose its sync group.`,
    );
    return organizationOnly;
  }
  return parseGroup(options.group);
}

const tableImports = "import { Schema } from 'effect';\n";

/** The declaration of a record in the contract: the record, and its type. */
function recordDeclaration(
  className: string,
  property: string,
  values: ReturnType<typeof groupValues>,
) {
  const fields = [
    "id: 'string'",
    ...(values.groupField ? [`${values.groupField}: 'string'`] : []),
    "createdAt: 'string'",
    "updatedAt: 'string'",
  ].join(', ');
  return [
    '/**',
    ` * ${className} records in the object pool. Screens read them through the sync`,
    ` * hooks in \`@repo/sync/ui/\`. ${values.groupNote}`,
    ' */',
    `export const ${property}Record = SyncRecord.record('${className}', {`,
    `  fields: { ${fields} },`,
    `  groups: [${values.groupRef}],`,
    '});',
    `export type ${className} = RowOf<typeof ${property}Record>;`,
  ].join('\n');
}

/**
 * Writes the row schema of a record in `repo/schema.ts`, its numbered SQLite
 * migration in `repo/migrations/`, and the mapping between a row and the
 * public record with its round-trip test.
 */
export function addTable(
  tree: Tree,
  packageName: string,
  record: string,
  group: GroupChoice = organizationOnly,
) {
  const directory = `packages/${packageName}`;
  const name = names(record);
  const values = groupValues(group);
  const sqlTable = name.fileName.replaceAll('-', '_');
  const groupColumnName = values.groupField
    ? values.groupField.replaceAll(/[A-Z]/gu, (letter) => `_${letter.toLowerCase()}`)
    : null;
  const title = name.fileName.replaceAll('-', ' ');
  const schemaFile = `${directory}/repo/schema.ts`;
  const table = [
    '',
    `/** Raw SQLite row shape for \`${sqlTable}\`. */`,
    `export const ${name.className}DbRow = Schema.Struct({`,
    '  id: Schema.String,',
    '  organization_id: Schema.String,',
    ...(groupColumnName ? [`  ${groupColumnName}: Schema.String,`] : []),
    '  created_at: Schema.Number,',
    '  updated_at: Schema.Number,',
    '});',
    '',
    `export type ${name.className}DbRow = typeof ${name.className}DbRow.Type;`,
    '',
    `/** The owner records of ${title}. Each one belongs to one organization. */`,
    `export type ${name.className}Row = {`,
    '  readonly id: string;',
    '  readonly organizationId: string;',
    ...(values.groupField ? [`  readonly ${values.groupField}: string;`] : []),
    '  readonly createdAt: Date;',
    '  readonly updatedAt: Date;',
    '};',
    '',
  ].join('\n');
  tree.write(schemaFile, `${tree.read(schemaFile, 'utf-8') ?? tableImports}${table}`);
  const migrationsDir = `${directory}/repo/migrations`;
  const existingSql = tree
    .children(migrationsDir)
    .filter((entry) => /^\d{4}_.*\.sql$/u.test(entry)).length;
  const prefix = String(existingSql + 1).padStart(4, '0');
  const migrationSql = [
    `CREATE TABLE IF NOT EXISTS ${sqlTable} (`,
    '  id TEXT PRIMARY KEY,',
    '  organization_id TEXT NOT NULL,',
    ...(groupColumnName ? [`  ${groupColumnName} TEXT NOT NULL,`] : []),
    '  created_at INTEGER NOT NULL,',
    '  updated_at INTEGER NOT NULL',
    ');',
    '',
  ].join('\n');
  tree.write(`${migrationsDir}/${prefix}_${sqlTable}.sql`, migrationSql);
  generateFiles(tree, path.join(import.meta.dirname, 'table'), `${directory}/repo`, {
    ...name,
    ...values,
    packageName,
    title,
  });
}

/**
 * Declares a record in the package contract, `packages/<pkg>/contract/<pkg>.ts`:
 * the record and its type, then the record in the contract's `records`. A
 * package with `repo/` also gets the table and the row mapping. The contract
 * must exist, and it must not declare the record yet.
 */
export function addRecord(tree: Tree, options: RecordOptions): GroupChoice {
  const directory = `packages/${options.package}`;
  const contractFile = `${directory}/contract/${options.package}.ts`;
  if (!tree.exists(`${directory}/package.json`)) {
    throw new Error(`${directory} does not exist. Run \`nx g @tools/generators:package\` first.`);
  }
  if (!tree.exists(contractFile)) {
    throw new Error(
      `${contractFile} does not exist. Run \`nx g @tools/generators:package ${options.package} --sections=contract,...\` first.`,
    );
  }
  const name = names(options.name);
  const property = `${name.propertyName}Record`;
  const source = tree.read(contractFile, 'utf-8') ?? '';
  if (RegistryTs.declaresConstant(source, property)) {
    throw new Error(
      `${contractFile} already declares \`${property}\`. Choose another record name.`,
    );
  }
  const group = chosenGroup(options);
  const values = groupValues(group);
  let next = RegistryTs.insertBeforeContract(
    source,
    recordDeclaration(name.className, name.propertyName, values),
  );
  next = RegistryTs.addImport(next, "import * as SyncRecord from '@repo/sync/contract/record';");
  next = RegistryTs.mergeNamedImport(next, '@repo/sync/contract/record', ['RowOf'], true);
  next = RegistryTs.addImport(next, values.groupImportLine);
  next = RegistryTs.addToArray(next, { property: 'records' }, property);
  tree.write(contractFile, next);
  WorkspaceTs.addDependencies(tree, directory, { '@repo/sync': 'workspace:*' }, ['../sync']);
  if (tree.exists(`${directory}/repo/migrations/.gitkeep`)) {
    addTable(tree, options.package, options.name, group);
  } else {
    logger.info(
      `${directory} has no repo/, so no table was added. The record lives only in the object pool.`,
    );
  }
  return group;
}

/** A record in the contract, and its table when the package has `repo/`. */
export function recordGenerator(tree: Tree, options: RecordOptions) {
  addRecord(tree, options);
  return WorkspaceTs.afterWrite(tree, true);
}
