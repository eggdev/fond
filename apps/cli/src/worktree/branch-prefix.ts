/**
 * The one rule for an agent's branch prefix, from clutch.yaml. auto-merge,
 * babysit, `pr`, `clutch worktree`, `clutch tickets` and `clutch metrics` all
 * read it here, so a branch that one of them makes is a branch that the others
 * know as an agent's.
 *
 * The CLI's TypeScript project cannot import a file under tools/, so
 * apps/cli/src/worktree/branch-prefix.ts holds the same text, byte for byte.
 * Its test fails when the two differ: change both together.
 */

/** The prefix when clutch.yaml names neither `pr.branchPrefix` nor a project. */
export const defaultBranchPrefix = 'clutch/cl-';

/** The value at `key` of an object, or undefined. */
function child(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;
}

/** The text at `key` of an object, or undefined when it is missing, empty or not text. */
function text(value: unknown, key: string) {
  const at = child(value, key);
  return typeof at === 'string' && at !== '' ? at : undefined;
}

/** A project name as a branch segment: lower case, with each run of other characters as one `-`. */
function projectSlug(project: string | undefined) {
  const slug = (project ?? '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9._-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
  return slug || undefined;
}

/**
 * The prefix that parsed clutch.yaml sets, where any key may be missing or of
 * the wrong type: `pr.branchPrefix`, else `<project>/<ticket prefix>-` from
 * the sanitized project name and the ticket prefix in lower case, or `cl`, the
 * letters of each issue id, with no ticket prefix. Undefined with no project.
 */
export function configuredBranchPrefix(config: unknown) {
  const explicit = text(child(config, 'pr'), 'branchPrefix');
  if (explicit) {
    return explicit;
  }
  const project = projectSlug(text(config, 'project'));
  const ticket = text(child(config, 'tickets'), 'prefix') ?? 'cl';
  return project ? `${project}/${ticket.toLowerCase()}-` : undefined;
}

/** The prefix of an agent's branch: the configured one, else `clutch/cl-`. */
export const branchPrefixOf = (config: unknown) =>
  configuredBranchPrefix(config) ?? defaultBranchPrefix;

/** The part of a prefix up to and with its last `/`: `shop/` for `shop/shop-`, and nothing for `shop-`. */
function prefixDir(prefix: string) {
  return prefix.slice(0, prefix.lastIndexOf('/') + 1);
}

/**
 * The namespace of a branch with no id, such as `shop/cart`: the configured
 * prefix's part before its last `/`, else the sanitized project name, else
 * `clutch`.
 */
export function branchNamespaceOf(config: unknown) {
  const dir = prefixDir(configuredBranchPrefix(config) ?? '').replace(/\/$/u, '');
  return dir || projectSlug(text(config, 'project')) || 'clutch';
}

/**
 * The branch of an issue or a ticket: the prefix, the number of the id, and
 * the slug. The prefix stands for the id's letters, as `pr open`, `pr ready`
 * and `pr sync` read it, so CL-201 in a project with the prefix `shop/shop-`
 * is `shop/shop-201-cart`, and SHOP-1000 with the prefix `shop-` is
 * `shop-1000-cart`. Each one starts with the prefix, so auto-merge and
 * babysit know it as an agent's.
 */
export function idBranch(prefix: string, id: string, slug: string) {
  const number = id.slice(id.indexOf('-') + 1).toLowerCase();
  return `${prefix}${number}-${slug}`;
}
