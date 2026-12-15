import type { Tree } from '@nx/devkit';
import { names } from '@nx/devkit';
import * as RegistryTs from '@tools/generators/shared/registry.ts';
import * as WorkspaceTs from '@tools/generators/shared/workspace.ts';
import * as RenderTs from '@tools/generators/workflow/render.ts';
import ts from 'typescript';

export type AppWorkflowOptions = {
  readonly package: string;
  readonly name: string;
};

/** Renders a pure, LemmaScript-verified application workflow kernel with Dafny postconditions. */
export function renderAppWorkflowMachine(className: string, propertyName: string): string {
  return [
    `export type ${className}State = 'draft' | 'pending' | 'approved' | 'rejected';`,
    `export type ${className}Event = 'submit' | 'approve' | 'reject';`,
    `export type ${className}Effect = 'notify-approver' | 'complete' | 'notify-rejected';`,
    '',
    'type TransitionSpec = {',
    `  readonly from: ${className}State;`,
    `  readonly event: ${className}Event;`,
    `  readonly to: ${className}State;`,
    `  readonly effects: ReadonlyArray<${className}Effect>;`,
    '};',
    '',
    'type MachineSpec = {',
    `  readonly initial: ${className}State;`,
    `  readonly states: ReadonlyArray<${className}State>;`,
    `  readonly terminal: ReadonlyArray<${className}State>;`,
    `  readonly events: ReadonlyArray<${className}Event>;`,
    `  readonly effects: ReadonlyArray<${className}Effect>;`,
    '  readonly transitions: ReadonlyArray<TransitionSpec>;',
    '};',
    '',
    'type StepOutcome = {',
    '  readonly allowed: boolean;',
    `  readonly state: ${className}State;`,
    `  readonly effects: ReadonlyArray<${className}Effect>;`,
    '};',
    '',
    `export function isTerminal(state: ${className}State): boolean {`,
    '  //@ verify',
    '  //@ pure',
    "  //@ ensures \\result === (state === 'approved' || state === 'rejected')",
    "  return state === 'approved' || state === 'rejected';",
    '}',
    '',
    `export function transition(state: ${className}State, event: ${className}Event): StepOutcome {`,
    '  //@ verify',
    '  //@ pure',
    '  //@ ensures isTerminal(state) ==> !\\result.allowed && \\result.state === state && \\result.effects.length === 0',
    '  //@ ensures !\\result.allowed ==> \\result.state === state && \\result.effects.length === 0',
    "  //@ ensures state === 'draft' && event === 'submit' ==> \\result.allowed && \\result.state === 'pending' && \\result.effects.length === 1 && \\result.effects[0] === 'notify-approver'",
    "  //@ ensures state === 'pending' && event === 'approve' ==> \\result.allowed && \\result.state === 'approved' && \\result.effects.length === 1 && \\result.effects[0] === 'complete'",
    "  //@ ensures state === 'pending' && event === 'reject' ==> \\result.allowed && \\result.state === 'rejected' && \\result.effects.length === 1 && \\result.effects[0] === 'notify-rejected'",
    "  if (state === 'draft' && event === 'submit') {",
    "    return { allowed: true, state: 'pending', effects: ['notify-approver'] };",
    '  }',
    "  if (state === 'pending' && event === 'approve') {",
    "    return { allowed: true, state: 'approved', effects: ['complete'] };",
    '  }',
    "  if (state === 'pending' && event === 'reject') {",
    "    return { allowed: true, state: 'rejected', effects: ['notify-rejected'] };",
    '  }',
    '  return { allowed: false, state, effects: [] };',
    '}',
    '',
    'export function spec(): MachineSpec {',
    '  //@ verify',
    '  //@ pure',
    "  //@ ensures \\result.initial === 'draft'",
    '  //@ ensures \\result.states.length === 4',
    '  //@ ensures \\result.terminal.length === 2',
    '  //@ ensures \\result.events.length === 3',
    '  //@ ensures \\result.effects.length === 3',
    '  //@ ensures \\result.transitions.length === 3',
    '  return {',
    "    initial: 'draft',",
    "    states: ['draft', 'pending', 'approved', 'rejected'],",
    "    terminal: ['approved', 'rejected'],",
    "    events: ['submit', 'approve', 'reject'],",
    "    effects: ['notify-approver', 'complete', 'notify-rejected'],",
    '    transitions: [',
    "      { from: 'draft', event: 'submit', to: 'pending', effects: ['notify-approver'] },",
    "      { from: 'pending', event: 'approve', to: 'approved', effects: ['complete'] },",
    "      { from: 'pending', event: 'reject', to: 'rejected', effects: ['notify-rejected'] },",
    '    ],',
    '  };',
    '}',
    '',
    '//@ skip',
    `export const ${propertyName}Machine = { spec, transition };`,
    '',
  ].join('\n');
}

function renderServerHandlers(
  packageName: string,
  fileName: string,
  className: string,
  propertyName: string,
): string {
  return [
    `import * as Contract from '@repo/${packageName}/contract/${packageName}';`,
    `import type { ${className}Event } from '@repo/${packageName}/workflows/${fileName}.machine';`,
    "import * as WorkflowEffects from '@repo/sync/service/workflow-effects';",
    "import * as Workflows from '@repo/sync/service/workflows';",
    "import type { ApplyWorkflowEventInput } from '@repo/sync/service/workflows';",
    "import { Effect } from 'effect';",
    '',
    `/** Exhaustive typed Effect handlers for side effects emitted by \`${packageName}/${fileName}\`. */`,
    `export const ${propertyName}WorkflowEffects = WorkflowEffects.defineWorkflowEffects(`,
    `  Contract.${propertyName}Workflow,`,
    `  Contract.${propertyName}WorkflowEffectJob,`,
    '  {',
    "    'notify-approver': () => Effect.void,",
    '    complete: () => Effect.void,',
    "    'notify-rejected': () => Effect.void,",
    '  },',
    ');',
    '',
    'const binding = {',
    `  workflow: Contract.${propertyName}Workflow,`,
    `  stateRecord: Contract.${propertyName}WorkflowState,`,
    `  effectJob: ${propertyName}WorkflowEffects,`,
    '  toRecord: WorkflowEffects.standardWorkflowRecord,',
    '};',
    '',
    `/** Applies one idempotent event to \`${packageName}/${fileName}\` atomically over SQLite, Outbox and EventLog. */`,
    `export function apply${className}Event(input: ApplyWorkflowEventInput<${className}Event>) {`,
    '  return Workflows.applyWorkflowEvent(binding, input);',
    '}',
    '',
  ].join('\n');
}

function renderUiQuery(
  packageName: string,
  fileName: string,
  className: string,
  propertyName: string,
): string {
  return [
    `import * as Contract from '@repo/${packageName}/contract/${packageName}';`,
    "import * as Client from '@repo/sync/ui/client';",
    "import type { ClientSync } from '@repo/sync/ui/client';",
    "import * as UiWorkflows from '@repo/sync/ui/workflows';",
    "import { Schema } from 'effect';",
    "import type { Layer } from 'effect';",
    "import { Query } from 'effect/ui';",
    '',
    `/** Live synced Effect UI query for the \`${packageName}/${fileName}\` workflow state. */`,
    `export class ${className}WorkflowQuery extends Query.StreamService<${className}WorkflowQuery>()(`,
    `  '${packageName}/${className}Workflow',`,
    '  {',
    '    args: { id: Schema.String },',
    `    success: Schema.UndefinedOr(Schema.declare(Contract.${propertyName}WorkflowState.is)),`,
    "    idleTimeToLive: '0 seconds',",
    '  },',
    ') {',
    `  static readonly layer: Layer.Layer<${className}WorkflowQuery, never, ClientSync> = this.toLayer(`,
    `    Client.clientQuery(({ id }: { id: string }) => UiWorkflows.workflowStateStream(Contract.${propertyName}WorkflowState, id)),`,
    '  );',
    '}',
    '',
  ].join('\n');
}

function findDefineContractOptions(node: ts.Node): ts.ObjectLiteralExpression | null {
  if (
    ts.isCallExpression(node) &&
    ((ts.isIdentifier(node.expression) && node.expression.text === 'defineContract') ||
      (ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'defineContract')) &&
    node.arguments[1] &&
    ts.isObjectLiteralExpression(node.arguments[1])
  ) {
    return node.arguments[1];
  }
  return ts.forEachChild(node, findDefineContractOptions) ?? null;
}

/** Ensures `property: [...]` exists inside `defineContract`'s options object, then adds `element`. */
function addToContractProperty(source: string, property: string, element: string): string {
  const file = ts.createSourceFile('contract.ts', source, ts.ScriptTarget.Latest, true);
  const target = findDefineContractOptions(file);
  if (!target) {
    throw new Error('The contract file has no `defineContract(...)` options object.');
  }
  const hasProperty = target.properties.some(
    (prop) => ts.isPropertyAssignment(prop) && prop.name.getText(file) === property,
  );
  if (hasProperty) {
    return RegistryTs.addToArray(source, { property }, element);
  }
  const last = target.properties.at(-1);
  if (!last) {
    const open = target.getStart(file) + 1;
    return `${source.slice(0, open)} ${property}: [${element}] ${source.slice(open)}`;
  }
  const afterLast = last.getEnd();
  const trailingComma = source.slice(afterLast, target.getEnd()).trimStart().startsWith(',');
  const insertAt = trailingComma ? source.indexOf(',', afterLast) + 1 : afterLast;
  const prefix = trailingComma
    ? `\n  ${property}: [${element}],`
    : `,\n  ${property}: [${element}]`;
  return `${source.slice(0, insertAt)}${prefix}${source.slice(insertAt)}`;
}

/**
 * Scaffolds a LemmaScript-verified application workflow inside an existing
 * package: pure `workflows/<name>.machine.ts`, Effect side-effect handlers in
 * `workflows/<name>.server.ts`, synced UI query in `ui/<name>-workflow.ts`,
 * contract registration and `LemmaScript-files.txt` manifest entry.
 */
export function addAppWorkflow(tree: Tree, options: AppWorkflowOptions): string {
  const packageName = options.package.trim();
  const workflowName = options.name.trim();
  RenderTs.assertKebab(workflowName, 'Workflow name');

  const directory = `packages/${packageName}`;
  const contractFile = `${directory}/contract/${packageName}.ts`;
  if (!tree.exists(`${directory}/package.json`)) {
    throw new Error(`${directory} does not exist. Run the package generator first.`);
  }
  if (!tree.exists(contractFile)) {
    throw new Error(
      `${contractFile} does not exist. Run \`nx g @tools/generators:package ${packageName} --sections=contract\` first.`,
    );
  }

  const name = names(workflowName);
  const machinePath = `${directory}/workflows/${name.fileName}.machine.ts`;
  const serverPath = `${directory}/workflows/${name.fileName}.server.ts`;
  const uiPath = `${directory}/ui/${name.fileName}-workflow.ts`;
  for (const candidate of [machinePath, serverPath, uiPath]) {
    if (tree.exists(candidate)) {
      throw new Error(`${candidate} already exists. Choose another workflow name.`);
    }
  }

  let contractSource = tree.read(contractFile, 'utf-8') ?? '';
  for (const constant of [
    `${name.propertyName}Workflow`,
    `${name.propertyName}WorkflowState`,
    `${name.propertyName}WorkflowEffectJob`,
  ]) {
    if (RegistryTs.declaresConstant(contractSource, constant)) {
      throw new Error(`${contractFile} already declares \`${constant}\`. Choose another name.`);
    }
  }

  RenderTs.ensureInProofManifest(tree, machinePath, true);
  tree.write(machinePath, renderAppWorkflowMachine(name.className, name.propertyName));
  tree.write(
    serverPath,
    renderServerHandlers(packageName, name.fileName, name.className, name.propertyName),
  );
  tree.write(uiPath, renderUiQuery(packageName, name.fileName, name.className, name.propertyName));

  const declarations = [
    `/** Application workflow derived from \`${machinePath}\`. */`,
    `export const ${name.propertyName}Workflow = SyncWorkflow.workflow('${packageName}/${name.fileName}', ${name.className}Machine.${name.propertyName}Machine);`,
    `export const ${name.propertyName}WorkflowState = SyncWorkflow.workflowStateRecord('${name.className}WorkflowState', ${name.propertyName}Workflow, {`,
    '  groups: [EngineGroups.organizationGroup.ofScope],',
    '});',
    `export const ${name.propertyName}WorkflowEffectJob = SyncWorkflow.workflowEffectJob(${name.propertyName}Workflow);`,
  ].join('\n');

  contractSource = RegistryTs.insertBeforeContract(contractSource, declarations);
  contractSource = RegistryTs.addImport(
    contractSource,
    `import * as ${name.className}Machine from '@repo/${packageName}/workflows/${name.fileName}.machine';`,
  );
  contractSource = RegistryTs.addImport(
    contractSource,
    "import * as EngineGroups from '@repo/sync/contract/engine-groups';",
  );
  contractSource = RegistryTs.addImport(
    contractSource,
    "import * as SyncWorkflow from '@repo/sync/contract/workflow';",
  );
  contractSource = addToContractProperty(
    contractSource,
    'records',
    `${name.propertyName}WorkflowState`,
  );
  contractSource = addToContractProperty(
    contractSource,
    'jobs',
    `${name.propertyName}WorkflowEffectJob`,
  );
  contractSource = addToContractProperty(
    contractSource,
    'workflows',
    `${name.propertyName}Workflow`,
  );
  tree.write(contractFile, contractSource);

  if (tree.exists(`${directory}/workflows/.gitkeep`)) {
    tree.delete(`${directory}/workflows/.gitkeep`);
  }
  if (tree.exists(`${directory}/ui/.gitkeep`)) {
    tree.delete(`${directory}/ui/.gitkeep`);
  }

  WorkspaceTs.addDependencies(
    tree,
    directory,
    { '@repo/sync': 'workspace:*', effect: WorkspaceTs.versionOf(tree, 'effect') },
    ['../sync'],
  );

  const pkgNames = names(packageName);
  const serverFile = `${directory}/runtime/server.server.ts`;
  WorkspaceTs.ensureFile(
    tree,
    serverFile,
    [
      `import * as Contract from '@repo/${packageName}/contract/${packageName}';`,
      "import * as ServerPackage from '@repo/sync/service/server-package.server';",
      '',
      '/** The server half of this package. The server app lists it in `packages`. */',
      `export const ${pkgNames.propertyName}Server = ServerPackage.serverPackage(Contract.${pkgNames.propertyName}Contract, { changes: [], jobs: [], routes: [] });`,
      '',
    ].join('\n'),
  );
  WorkspaceTs.register(
    tree,
    serverFile,
    `import * as ${name.className}WorkflowServer from '@repo/${packageName}/workflows/${name.fileName}.server';`,
    { property: 'jobs' },
    `${name.className}WorkflowServer.${name.propertyName}WorkflowEffects`,
  );
  WorkspaceTs.addAppDependency(tree, 'apps/api/package.json', `@repo/${packageName}`);
  return machinePath;
}

/** Creates a verified application workflow, generates its Dafny proof artifacts and formats the workspace. */
export function appWorkflowGenerator(tree: Tree, options: AppWorkflowOptions) {
  const machinePath = addAppWorkflow(tree, options);
  const formatAndSync = WorkspaceTs.afterWrite(tree, true);
  const generateProofs = RenderTs.afterWorkflowWrite(tree, machinePath);
  return () => {
    formatAndSync();
    generateProofs();
  };
}
