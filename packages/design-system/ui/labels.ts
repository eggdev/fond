/**
 * Fills the `{name}` slots of a label template, such as
 * `fillLabel('Move {item} to {column}', { item: 'Ada', column: 'Done' })`.
 * A slot with no value stays as written.
 */
export const fillLabel = (
  template: string,
  values: Readonly<globalThis.Record<string, string | number>>,
): string =>
  template.replaceAll(/\{(\w+)\}/gu, (slot, name: string) =>
    name in values ? String(values[name]) : slot,
  );
