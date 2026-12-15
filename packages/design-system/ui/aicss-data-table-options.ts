export type AiCssDataTableRow = {
  readonly model: string;
  readonly context: string;
  readonly price: string;
};

export type AiCssDataTableOptions = {
  readonly key?: string;
  readonly rows?: ReadonlyArray<AiCssDataTableRow>;
  readonly className?: string;
};

/** The header of each column. The context and price columns align to the end so figures line up. */
export const aicssDataTableColumns = [
  { label: 'Model', align: 'start' },
  { label: 'Context', align: 'end' },
  { label: '$/1M in', align: 'end' },
] as const;

export const aicssDataTableRows: ReadonlyArray<AiCssDataTableRow> = [
  { model: 'gpt-4o', context: '128k', price: '$5.00' },
  { model: 'claude-3.5', context: '200k', price: '$3.00' },
  { model: 'llama-3.1', context: '128k', price: '$0.90' },
];

/** The brand tile of a model: its fill and a one letter mark. */
export const aicssBrandOf = (model: string) => {
  if (model.startsWith('gpt')) {
    return { fill: 'oklch(0.6374 0.1242 169.506)', mark: 'O' };
  }
  if (model.startsWith('claude')) {
    return { fill: 'oklch(0.6724 0.1308 38.7559)', mark: 'A' };
  }
  return { fill: 'oklch(0.5641 0.2402 261.1532)', mark: 'M' };
};
