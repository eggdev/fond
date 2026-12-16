import { Schema } from 'effect';

export const InvoiceLineSchema = Schema.Struct({
  id: Schema.Number,
  desc: Schema.String,
  qty: Schema.String,
  rate: Schema.String,
});

export type InvoiceLine = typeof InvoiceLineSchema.Type;

export const TAX_RATES = [0, 0.05, 0.085] as const;

export const INITIAL_LINES: ReadonlyArray<InvoiceLine> = [
  { id: 1, desc: 'Fernhill clinic plan, 4 practitioners, November', qty: '4', rate: '39' },
  { id: 2, desc: 'Booking page set-up and room import', qty: '1', rate: '250' },
  { id: 3, desc: 'Appointment reminder texts', qty: '1200', rate: '0.04' },
];

export const INITIAL_NOTE =
  'Thank you for booking with Fernhill. Payment is due within 30 days by bank transfer.';

const parsePositive = (text: string): number => {
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const toCents = (n: number) => Math.round(n * 100 + Number.EPSILON);

export const lineCents = (line: InvoiceLine) =>
  toCents(parsePositive(line.qty) * parsePositive(line.rate));

export const formatMoney = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export const formatPct = (rate: number) => `${Number((rate * 100).toFixed(2))}%`;
