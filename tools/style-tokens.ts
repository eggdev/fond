import * as ClassPolicyMjs from '@tools/lint/class-policy.mjs';
import { Predicate } from 'effect';

/**
 * The token rules of a StyleX style file, which the Tailwind class lint
 * (`repo-classes/no-arbitrary-values`, `speed-tokens-only`,
 * `no-transition-all`) cannot read: each color, size, radius, shadow, font and
 * speed comes from a token of tokens.stylex.ts, and no transition tweens every
 * property. `bun run tokens` runs it on each style file and its native
 * override. It shares each value rule with `repo-classes/raw-style-values`
 * through `styleValueProblem`. See docs/principles/design-tokens.md.
 */

/** Each leaf value of a StyleX property: the plain value and the value of each condition. */
function leaves(value: unknown): unknown[] {
  return Predicate.isObject(value) && !Array.isArray(value)
    ? Object.values(value).flatMap(leaves)
    : [value];
}

/**
 * Each token-rule problem of the namespaces of one style file, as
 * `<file>: <export>.<namespace>.<property>: <problem>`.
 */
export function styleTokenProblems(
  file: string,
  exports: ReadonlyArray<{ readonly name: string; readonly namespaces: object }>,
  themeVariables: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  const inspect = (location: string, style: object) => {
    for (const [property, value] of Object.entries(style)) {
      const path = `${location}.${property}`;
      if (/^[:@&]/u.test(property) && Predicate.isObject(value)) {
        inspect(path, value);
        continue;
      }
      for (const leaf of leaves(value)) {
        const problem = ClassPolicyMjs.styleValueProblem(property, leaf, themeVariables);
        if (problem) {
          problems.push(`${file}: ${path}: ${problem.text}.`);
        }
      }
    }
  };
  for (const { name, namespaces } of exports) {
    for (const [namespace, style] of Object.entries(namespaces)) {
      if (Predicate.isObject(style)) {
        inspect(`${name}.${namespace}`, style);
      }
    }
  }
  return problems;
}
