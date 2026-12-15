export type ExtractFieldSpec = {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly confidence: number;
};

/** In the order the reader finds them. */
export const EXTRACT_FIELDS: ReadonlyArray<ExtractFieldSpec> = [
  { key: 'supplier', label: 'Supplier', value: 'Brackenwood Medical Supply Co.', confidence: 0.99 },
  { key: 'invoice_number', label: 'Invoice number', value: 'BW-2291', confidence: 0.98 },
  { key: 'issue_date', label: 'Issue date', value: '2026-10-14', confidence: 0.96 },
  { key: 'due_date', label: 'Due date', value: '2026-11-13', confidence: 0.94 },
  { key: 'bill_to', label: 'Bill to', value: 'Fernhill Clinics Ltd', confidence: 0.97 },
  { key: 'po_number', label: 'Purchase order', value: 'FH-PO-0387', confidence: 0.88 },
  {
    key: 'l1_description',
    label: 'Line 1 description',
    value: 'Nitrile exam gloves, box of 200',
    confidence: 0.95,
  },
  { key: 'l1_quantity', label: 'Line 1 quantity', value: '24', confidence: 0.99 },
  { key: 'l1_amount', label: 'Line 1 amount', value: '312.00', confidence: 0.99 },
  {
    key: 'l2_description',
    label: 'Line 2 description',
    value: 'Couch roll, 50 m',
    confidence: 0.93,
  },
  { key: 'l2_quantity', label: 'Line 2 quantity', value: '40', confidence: 0.99 },
  { key: 'l2_amount', label: 'Line 2 amount', value: '236.00', confidence: 0.98 },
  {
    key: 'l3_description',
    label: 'Line 3 description',
    value: 'Thermometer probe covers',
    confidence: 0.84,
  },
  { key: 'l3_quantity', label: 'Line 3 quantity', value: '12', confidence: 0.99 },
  { key: 'l3_amount', label: 'Line 3 amount', value: '84.00', confidence: 0.81 },
  { key: 'subtotal', label: 'Subtotal', value: '632.00', confidence: 0.99 },
  { key: 'tax', label: 'Tax at 8%', value: '50.56', confidence: 0.9 },
  { key: 'total', label: 'Total due', value: '682.56', confidence: 0.99 },
];

export const extractIndexOf = (key: string) => EXTRACT_FIELDS.findIndex((f) => f.key === key);

/** Under this the reader asks you to look. */
export const EXTRACT_LOW = 0.85;

export const EXTRACT_DEFAULT_FILE = { name: 'brackenwood-invoice-2291.pdf', size: 88_064 };

/** Zoom steps, in percent. The page fits the panel at 169. */
export const EXTRACT_ZOOMS = [50, 75, 100, 125, 150, 169, 200, 250] as const;
export const EXTRACT_FIT = 5;

export const EXTRACT_TICK_MS = 240;

export const extractPct = (n: number) => `${Math.round(n * 100)}%`;

export type ExtractJson =
  | null
  | string
  | number
  | ReadonlyArray<ExtractJson>
  | { readonly [key: string]: ExtractJson };

export const prettyExtractJson = (value: ExtractJson, depth = 0): string => {
  const pad = '  '.repeat(depth);
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (globalThis.Array.isArray(value)) {
    if (value.length === 0) {
      return '[]';
    }
    return `[\n${value.map((v) => `${pad}  ${prettyExtractJson(v, depth + 1)}`).join(',\n')}\n${pad}]`;
  }
  const entries = Object.entries(value);
  const flat = entries.every(([, v]) => v === null || typeof v !== 'object');
  if (flat && depth > 1) {
    return `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;
  }
  return `{\n${entries.map(([k, v]) => `${pad}  ${JSON.stringify(k)}: ${prettyExtractJson(v, depth + 1)}`).join(',\n')}\n${pad}}`;
};

export const EXTRACT_SCHEMA: ExtractJson = {
  type: 'object',
  properties: {
    supplier: { type: 'string' },
    invoice_number: { type: 'string' },
    issue_date: { type: 'string', format: 'date' },
    due_date: { type: 'string', format: 'date' },
    bill_to: { type: 'string' },
    po_number: { type: 'string' },
    line_items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          quantity: { type: 'integer' },
          amount: { type: 'number' },
        },
      },
    },
    subtotal: { type: 'number' },
    tax: { type: 'number' },
    total: { type: 'number' },
  },
};

export const EXTRACT_INVOICE_ROWS = [
  ['l1', 'Nitrile exam gloves, box of 200', '24', '13.00', '312.00'],
  ['l2', 'Couch roll, 50 m', '40', '5.90', '236.00'],
  ['l3', 'Thermometer probe covers', '12', '7.00', '84.00'],
] as const;

export const EXTRACT_HEADER_FIELDS = [
  'supplier',
  'invoice_number',
  'issue_date',
  'due_date',
  'bill_to',
  'po_number',
] as const;

export const EXTRACT_SUMMARY_FIELDS = ['subtotal', 'tax', 'total'] as const;
