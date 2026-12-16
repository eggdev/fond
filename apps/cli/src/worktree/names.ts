import * as BranchPrefix from '@/worktree/branch-prefix';

/** A slug names one task checkout: lower case letters, digits and dashes. */
const slugPattern = /^[a-z0-9][a-z0-9-]*$/u;
/** An issue id such as CL-201 or CL-1002, or a ticket id such as SHOP-1000. */
const issuePattern = /^[A-Z][A-Z0-9]*-\d{3,}[a-z]?$/u;

/** Throws unless `slug` can name a folder and a branch. */
export function checkSlug(slug: string | undefined): string {
  if (!slug || !slugPattern.test(slug)) {
    throw new Error(
      'Give a slug of lower case letters, digits and dashes, such as cart-total: clutch worktree new <slug>.',
    );
  }
  return slug;
}

/** Where a task's branch goes: the namespace of a branch with no issue, and the prefix of one with an issue. */
type BranchScheme = { readonly namespace: string; readonly prefix: string };

const defaultScheme: BranchScheme = {
  namespace: 'clutch',
  prefix: BranchPrefix.defaultBranchPrefix,
};

/**
 * The branch for a task: `idBranch` with an issue, such as
 * `shop/shop-201-cart` for SHOP-201 or CL-201, or `<namespace>/<slug>`.
 */
export function branchName(slug: string, issue?: string, scheme = defaultScheme): string {
  if (issue === undefined) {
    return `${scheme.namespace}/${slug}`;
  }
  if (!issuePattern.test(issue)) {
    throw new Error(`--issue takes an id such as CL-201, not ${issue}.`);
  }
  return BranchPrefix.idBranch(scheme.prefix, issue, slug);
}

/**
 * The issue that a branch name links to, such as CL-201 for
 * `clutch/cl-201-worktree`, SHOP-201 for `shop/shop-201-cart` or `shop-201-cart`,
 * or null. A number of 4 digits may be a ticket's, so it names no issue here.
 */
export function issueOf(branch: string | null): string | null {
  const match = branch
    ? /^(?:[a-z0-9._-]+\/)?([a-z][a-z0-9]*)-(\d{3}[a-z]?)(?:-|$)/iu.exec(branch)
    : null;
  if (!match?.[1] || !match[2]) {
    return null;
  }
  return `${match[1].toUpperCase()}-${match[2].toLowerCase()}`;
}
