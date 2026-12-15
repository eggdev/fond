import { Schema } from 'effect';

/**
 * What a block shows while its data loads: `ready` draws the data, `loading`
 * a skeleton in its shape, and `error` the caller's `errorMessage` with a
 * retry. See docs/contributing/architecture/component-contract.md#props.
 */
export const blockStatus = Schema.Literals(['ready', 'loading', 'error']);
export type BlockStatus = typeof blockStatus.Type;

/** The words a block shows: the caller's over the English defaults, skipping any left undefined. */
export function withLabels<L extends Readonly<globalThis.Record<string, string>>>(
  defaults: L,
  labels: { readonly [K in keyof L]?: string | undefined } | undefined,
): L {
  if (labels === undefined) {
    return defaults;
  }
  const given = Object.entries(labels).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  return { ...defaults, ...Object.fromEntries(given) };
}

/**
 * The one next action of a block's empty state, such as `Create issue`. The
 * block draws it as a secondary button. Charts take the same shape.
 */
export type BlockEmptyAction<M> = { readonly label: string; readonly onPress: M };
