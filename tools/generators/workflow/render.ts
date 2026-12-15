import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import type { Tree } from '@nx/devkit';
import ts from 'typescript';
import { parse } from 'yaml';

type StepBinding = {
  readonly description?: string;
  readonly agent?: string;
  readonly skill?: string;
  readonly command?: ReadonlyArray<string>;
  readonly prompt?: string;
};

type StepSpec = {
  readonly id: string;
  readonly dependsOn: ReadonlyArray<string>;
  readonly required: boolean;
};

export type WorkflowStepInput = StepSpec & StepBinding;

type WorkflowGraph = {
  readonly name: string;
  readonly execution: 'parallel' | 'sequential';
  readonly maxRounds: number;
  readonly steps: ReadonlyArray<StepSpec>;
};

export type WorkflowConfigInput = Omit<WorkflowGraph, 'steps'> & {
  readonly description: string;
  readonly onFailAgent?: string;
  readonly steps: ReadonlyArray<WorkflowStepInput>;
};

const kebab = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;

export function assertKebab(value: string, label: string) {
  if (!kebab.test(value)) {
    throw new Error(
      `${label} must be lowercase kebab case, such as "security-review". Got "${value}".`,
    );
  }
}

export function workflowFactoryRoot(tree: Tree) {
  const text = tree.read('clutch.yaml', 'utf-8');
  const config = text === null ? null : (parse(text) as { factory?: { root?: unknown } } | null);
  const root = config?.factory?.root ?? 'factory';
  if (typeof root !== 'string' || !root.trim() || path.isAbsolute(root) || root.includes('\\')) {
    throw new Error('factory.root must be a repository-relative path.');
  }
  const normalized = path.posix.normalize(root);
  if (normalized === '..' || normalized.startsWith('../')) {
    throw new Error('factory.root must stay inside the repository.');
  }
  return normalized;
}

export function runnableBinding(
  tree: Tree,
  root: string,
  agent: string | undefined,
  command: ReadonlyArray<string> | undefined,
): StepBinding {
  const name = agent?.trim();
  if (name) {
    assertKebab(name, 'Agent name');
    if (!tree.exists(path.posix.join(root, 'agents', name, 'agent.md'))) {
      throw new Error(`No file ${path.posix.join(root, 'agents', name, 'agent.md')}.`);
    }
  }
  if (command?.some((part) => !part.trim())) {
    throw new Error('A command must not contain empty arguments.');
  }
  if (!name && !command?.length) {
    throw new Error('A workflow step requires an agent or a command.');
  }
  return {
    ...(name ? { agent: name } : {}),
    ...(command?.length ? { command } : {}),
  };
}

const graphTypes = `type WorkflowStepSpec = {
  readonly id: string;
  readonly dependsOn: ReadonlyArray<string>;
  readonly required: boolean;
};

type WorkflowGraphSpec = {
  readonly name: string;
  readonly execution: 'parallel' | 'sequential';
  readonly maxRounds: number;
  readonly steps: ReadonlyArray<WorkflowStepSpec>;
};`;

function workflowParts(config: WorkflowConfigInput) {
  const ids = new Set<string>();
  const steps: StepSpec[] = [];
  const bindings: Record<string, StepBinding> = {};
  for (const { id, dependsOn, required, ...binding } of config.steps) {
    assertKebab(id, 'Step name');
    if (ids.has(id)) {
      throw new Error(`Workflow "${config.name}" already declares step "${id}".`);
    }
    if (!binding.agent && !binding.command?.length) {
      throw new Error(`Step "${id}" requires an agent or a command.`);
    }
    ids.add(id);
    steps.push({ id, dependsOn: [...new Set(dependsOn)], required });
    Object.defineProperty(bindings, id, { value: binding, enumerable: true });
  }
  return { steps, bindings };
}

function renderRegions(config: WorkflowConfigInput) {
  const { steps, bindings } = workflowParts(config);
  const { name, execution, maxRounds, description, onFailAgent } = config;
  const contracts = [
    `\\result.name === ${JSON.stringify(name)}`,
    `\\result.execution === ${JSON.stringify(execution)}`,
    `\\result.maxRounds === ${maxRounds} && \\result.maxRounds >= 1`,
    `\\result.steps.length === ${steps.length}`,
    ...steps.flatMap((step, i) => {
      const at = `\\result.steps[${i}]`;
      return [
        `${at}.id === ${JSON.stringify(step.id)} && ${at}.required === ${step.required}`,
        `${at}.dependsOn.length === ${step.dependsOn.length}`,
        ...step.dependsOn.map((dep, j) => `${at}.dependsOn[${j}] === ${JSON.stringify(dep)}`),
      ];
    }),
  ];
  return {
    graph: [
      'export function workflowSpec(): WorkflowGraphSpec {',
      '  //@ verify',
      '  //@ pure',
      ...contracts.map((contract) => `  //@ ensures ${contract}`),
      `  return ${JSON.stringify({ name, execution, maxRounds, steps }, null, 2).replaceAll('\n', '\n  ')};`,
      '}',
    ].join('\n'),
    bindings: `export const workflowBindings = ${JSON.stringify({ description, onFailAgent, steps: bindings }, null, 2)} as const;`,
  };
}

export function renderWorkflowMachine(config: WorkflowConfigInput): string {
  const { graph, bindings } = renderRegions(config);
  return `${graphTypes}\n\n${graph}\n\n//@ skip\n${bindings}\n`;
}

/** Reads literal declarations without executing project code in Nx. */
function evalLiteral(node: ts.Expression): unknown {
  if (
    ts.isAsExpression(node) ||
    ts.isParenthesizedExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return evalLiteral(node.expression);
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
    return node.kind === ts.SyntaxKind.TrueKeyword;
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map((el) => evalLiteral(el));
  }
  if (ts.isObjectLiteralExpression(node)) {
    const fields = node.properties.map((prop) => {
      if (
        !ts.isPropertyAssignment(prop) ||
        !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
      ) {
        throw new Error(`Unsupported workflow property: ${prop.getText()}`);
      }
      return [prop.name.text, evalLiteral(prop.initializer)] as const;
    });
    if (new Set(fields.map(([key]) => key)).size !== fields.length) {
      throw new Error('Duplicate workflow object property.');
    }
    return Object.fromEntries(fields);
  }
  throw new Error(`Unsupported workflow expression: ${node.getText()}`);
}

function workflowSource(source: string, file: string) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const graph = sf.statements.find(
    (stmt) => ts.isFunctionDeclaration(stmt) && stmt.name?.text === 'workflowSpec',
  );
  if (!graph || !ts.isFunctionDeclaration(graph) || graph.body?.statements.length !== 1) {
    throw new Error(`${file} must export a literal workflowSpec() graph to use workflow-step.`);
  }
  const ret = graph.body.statements[0];
  if (!ret || !ts.isReturnStatement(ret) || !ret.expression) {
    throw new Error(`${file} must return a literal workflowSpec() graph to use workflow-step.`);
  }
  const bindings = sf.statements.find((stmt) => {
    if (!ts.isVariableStatement(stmt) || stmt.declarationList.declarations.length !== 1) {
      return false;
    }
    const decl = stmt.declarationList.declarations[0];
    return decl && ts.isIdentifier(decl.name) && decl.name.text === 'workflowBindings';
  });
  const initializer =
    bindings && ts.isVariableStatement(bindings)
      ? bindings.declarationList.declarations[0]?.initializer
      : undefined;
  if (!bindings || !initializer) {
    throw new Error(`${file} must declare a standalone workflowBindings constant.`);
  }
  const spec = evalLiteral(ret.expression) as WorkflowGraph;
  const metadata = evalLiteral(initializer) as {
    description: string;
    onFailAgent?: string;
    steps: Record<string, StepBinding>;
  };
  const ids = new Set(spec.steps.map((step) => step.id));
  if (ids.size !== spec.steps.length) {
    throw new Error(`${file} has duplicate step IDs.`);
  }
  if (
    Object.keys(metadata.steps).length !== ids.size ||
    [...ids].some((id) => !Object.hasOwn(metadata.steps, id))
  ) {
    throw new Error(`${file} has missing or extra workflow step bindings.`);
  }
  const { description, onFailAgent, steps } = metadata;
  const config: WorkflowConfigInput = {
    name: spec.name,
    execution: spec.execution,
    maxRounds: spec.maxRounds,
    description,
    ...(onFailAgent === undefined ? {} : { onFailAgent }),
    steps: spec.steps.map((step) => ({ ...steps[step.id], ...step })),
  };
  return { config, graph, bindings };
}

export function parseWorkflowConfigSource(source: string, file: string): WorkflowConfigInput {
  return workflowSource(source, file).config;
}

/** Replaces only the graph and bindings, leaving other exports and helpers intact. */
export function extendWorkflowSource(source: string, file: string, step: WorkflowStepInput) {
  const { config, graph, bindings } = workflowSource(source, file);
  const regions = renderRegions({ ...config, steps: [...config.steps, step] });
  return [
    { node: graph, replacement: regions.graph },
    { node: bindings, replacement: regions.bindings },
  ]
    .toSorted((a, b) => b.node.getStart() - a.node.getStart())
    .reduce(
      (text, { node, replacement }) =>
        text.slice(0, node.getStart()) + replacement + text.slice(node.getEnd()),
      source,
    );
}

/** Appends a manifest entry without moving or removing its existing comments. */
export function ensureInProofManifest(tree: Tree, entryPath: string, creating = false) {
  const manifest = 'LemmaScript-files.txt';
  const existing = tree.read(manifest, 'utf-8') ?? '';
  const seen = new Set<string>();
  for (const line of existing.split('\n').map((raw) => raw.trim())) {
    if (!line || line.startsWith('#')) {
      continue;
    }
    const entry = line.split(/\s+/u)[0]?.replaceAll('\\', '/');
    if (!entry) {
      continue;
    }
    if (seen.has(entry) || (creating && entry === entryPath)) {
      throw new Error(`${manifest}: duplicate entry ${entry}.`);
    }
    seen.add(entry);
  }
  if (!seen.has(entryPath)) {
    const separator = existing && !existing.endsWith('\n') ? '\n' : '';
    tree.write(manifest, `${existing}${separator}${entryPath}\n`);
  }
}

/** Regenerates proof artifacts, using LemmaScript's merge for hand-edited Dafny. */
export function afterWorkflowWrite(tree: Tree, machinePath: string) {
  return () => {
    const abs = path.join(tree.root, machinePath);
    execFileSync('bun', ['x', 'oxfmt', machinePath], { cwd: tree.root, stdio: 'inherit' });
    const dfy = `${abs.slice(0, -'.ts'.length)}.dfy`;
    const gen = `${dfy}.gen`;
    const proofExists = existsSync(dfy);
    if (proofExists && !existsSync(gen)) {
      throw new Error(
        `Cannot regenerate ${machinePath} safely without its existing .dfy.gen merge base.`,
      );
    }
    const edited = proofExists && !readFileSync(dfy).equals(readFileSync(gen));
    execFileSync('bun', ['x', 'lsc', edited ? 'regen' : 'gen', '--backend=dafny', machinePath], {
      cwd: tree.root,
      stdio: 'inherit',
    });
    if (proofExists && !edited) {
      copyFileSync(gen, dfy);
      rmSync(`${dfy}.base`, { force: true });
    }
  };
}
