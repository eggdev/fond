import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Effect, Match, Schema } from 'effect';

const DeliveryState = Schema.Literals(['ok', 'failed', 'retrying']);

export const Delivery = Schema.Struct({
  id: Schema.String,
  event: Schema.String,
  /** 200 for a 2xx answer, 500 for a server error, 0 for a timeout. */
  status: Schema.Number,
  at: Schema.Number,
  ms: Schema.Number,
  attempt: Schema.Number,
  state: DeliveryState,
  /** A short id the payload's ids are built from. */
  ref: Schema.String,
  /** Set once a delivery was retried by hand. */
  retriedAt: Schema.NullOr(Schema.Number),
});
export type Delivery = typeof Delivery.Type;

export const Endpoint = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.String,
  added: Schema.String,
  addedBy: Schema.String,
  secret: Schema.String,
  apiVersion: Schema.String,
  /** Deliveries answered with 2xx in each hour of the day, 00:00 to 23:00. */
  delivered: Schema.Array(Schema.Number),
  failed: Schema.Array(Schema.Number),
  deliveries: Schema.Array(Delivery),
});
export type Endpoint = typeof Endpoint.Type;

const DAY_START = Date.UTC(2026, 9, 31);
const at = (hour: number, minute: number) => DAY_START + (hour * 60 + minute) * 60_000;

/** When a failed delivery is retried by hand: the clock the retry is stamped with. */
export const RETRY_AT = at(16, 58);

/** How long a manual retry takes before the endpoint answers. */
export const RETRY_MS = 1100;

export const BAR_DELIVERED = BlockColors.hueColors.sky.fill;
export const BAR_FAILED = BlockColors.hueColors.orange.fill;

/** Spread `total` over `base`'s shape, whole numbers, summing exactly. */
const fit = (base: ReadonlyArray<number>, total: number): number[] => {
  const sum = base.reduce((a, b) => a + b, 0);
  const scaled = base.map((n) => Math.round((n * total) / sum));
  const diff = total - scaled.reduce((a, b) => a + b, 0);
  const peak = scaled.indexOf(Math.max(...scaled));
  return scaled.map((n, i) => (i === peak ? n + diff : n));
};

const SHAPE = [4, 5, 4, 5, 5, 4, 4, 12, 10, 16, 9, 13, 14, 11, 15, 11, 10, 16, 12, 15, 5, 5, 5, 6];

export const none = (hours: number): number[] => globalThis.Array.from({ length: hours }, () => 0);
const spike = (spec: Readonly<globalThis.Record<number, number>>): number[] =>
  none(24).map((_, i) => spec[i] ?? 0);

const demoSecret = (suffix: string) => ['whsec', 'test', suffix].join('_');

export const INITIAL_ENDPOINTS: ReadonlyArray<Endpoint> = [
  {
    id: 'desk',
    name: 'Front desk board',
    url: 'desk.harbour-clinic.example/hooks/fernhill',
    added: '4 March 2026',
    addedBy: 'Priya Nair',
    secret: demoSecret('8d2c41e7b60a3f9a'),
    apiVersion: '2026-09-01',
    delivered: [...SHAPE],
    failed: spike({ 10: 1, 14: 1, 15: 2 }),
    deliveries: [
      {
        id: 'd1',
        event: 'booking.created',
        status: 200,
        at: at(16, 42),
        ms: 182,
        attempt: 1,
        state: 'ok',
        ref: 'a91x2',
        retriedAt: null,
      },
      {
        id: 'd2',
        event: 'visit.checked_in',
        status: 500,
        at: at(15, 18),
        ms: 1204,
        attempt: 3,
        state: 'failed',
        ref: 'd2fro',
        retriedAt: null,
      },
      {
        id: 'd3',
        event: 'booking.cancelled',
        status: 200,
        at: at(15, 3),
        ms: 164,
        attempt: 1,
        state: 'ok',
        ref: 'k4m8q',
        retriedAt: null,
      },
      {
        id: 'd4',
        event: 'booking.created',
        status: 0,
        at: at(14, 51),
        ms: 10_000,
        attempt: 3,
        state: 'failed',
        ref: 't7w0c',
        retriedAt: null,
      },
      {
        id: 'd5',
        event: 'patient.updated',
        status: 200,
        at: at(13, 27),
        ms: 97,
        attempt: 1,
        state: 'ok',
        ref: 'p3n6e',
        retriedAt: null,
      },
    ],
  },
  {
    id: 'billing',
    name: 'Billing sync',
    url: 'ledger.millane-health.example/v2/events',
    added: '19 May 2026',
    addedBy: 'Tom Okafor',
    secret: demoSecret('41f7e0b9c25d71c4'),
    apiVersion: '2026-09-01',
    delivered: fit(SHAPE, 142),
    failed: none(24),
    deliveries: [
      {
        id: 'b1',
        event: 'invoice.paid',
        status: 200,
        at: at(16, 5),
        ms: 121,
        attempt: 1,
        state: 'ok',
        ref: 'i8h2v',
        retriedAt: null,
      },
      {
        id: 'b2',
        event: 'invoice.created',
        status: 200,
        at: at(14, 40),
        ms: 98,
        attempt: 1,
        state: 'ok',
        ref: 'i1c9r',
        retriedAt: null,
      },
      {
        id: 'b3',
        event: 'payment.refunded',
        status: 200,
        at: at(11, 12),
        ms: 143,
        attempt: 1,
        state: 'ok',
        ref: 'r5y3j',
        retriedAt: null,
      },
    ],
  },
  {
    id: 'text',
    name: 'Text reminders',
    url: 'notify.northgate-care.test/fernhill',
    added: '2 July 2026',
    addedBy: 'Ana Ruiz',
    secret: demoSecret('c06a93d1f48e90b2'),
    apiVersion: '2026-06-15',
    delivered: fit(SHAPE, 176),
    failed: spike({ 9: 1, 13: 1, 16: 1, 20: 1 }),
    deliveries: [
      {
        id: 't1',
        event: 'reminder.sent',
        status: 200,
        at: at(16, 30),
        ms: 233,
        attempt: 1,
        state: 'ok',
        ref: 'm2q7z',
        retriedAt: null,
      },
      {
        id: 't2',
        event: 'reminder.sent',
        status: 500,
        at: at(15, 55),
        ms: 876,
        attempt: 3,
        state: 'failed',
        ref: 'm9u4b',
        retriedAt: null,
      },
      {
        id: 't3',
        event: 'reply.received',
        status: 200,
        at: at(12, 10),
        ms: 187,
        attempt: 1,
        state: 'ok',
        ref: 'x6s1k',
        retriedAt: null,
      },
    ],
  },
];

const pad = (n: number): string => String(n).padStart(2, '0');

/** "14:32" or, with seconds, "14:32:09", in UTC. */
export const formatClock = (ms: number, seconds = false): string => {
  const d = new Date(ms);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${seconds ? `:${pad(d.getUTCSeconds())}` : ''}`;
};

const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`;

const dataFor = (d: Delivery): globalThis.Record<string, unknown> => {
  const kind = d.event.split('.')[0];
  return Match.value(kind).pipe(
    Match.whenOr('invoice', 'payment', () => ({
      invoice_id: `inv_test_${d.ref}`,
      amount_cents: 7800,
      currency: 'gbp',
      clinic: 'Mill Lane',
    })),
    Match.whenOr('reminder', 'reply', () => ({
      message_id: `msg_test_${d.ref}`,
      channel: 'sms',
      booking_id: `bk_test_${d.ref}`,
      clinic: 'Northgate',
    })),
    Match.when('patient', () => ({
      patient_id: `pt_test_${d.ref}`,
      changed: ['phone', 'preferred_clinic'],
      clinic: 'Harbour Street',
    })),
    Match.orElse(() => ({
      booking_id: `bk_test_${d.ref}`,
      clinic: 'Harbour Street',
      practitioner: 'Dr Lena Moss',
      room: 'Room 3',
      starts_at: '2026-11-02T09:30:00Z',
    })),
  );
};

export const payloadText = (e: Endpoint, d: Delivery): string =>
  JSON.stringify(
    {
      id: `evt_test_${d.ref}`,
      type: d.event,
      created: iso(d.at),
      api_version: e.apiVersion,
      data: dataFor(d),
    },
    null,
    2,
  );

export const stamp = (d: Delivery) => Math.floor((d.retriedAt ?? d.at) / 1000);
export const failing = (e: Endpoint) => e.deliveries.filter((d) => d.state === 'failed').length;

export const totals = (e: Endpoint) => {
  const delivered = e.delivered.reduce((a, b) => a + b, 0);
  const failed = e.failed.reduce((a, b) => a + b, 0);
  return {
    delivered,
    failed,
    rate: delivered + failed === 0 ? null : (delivered / (delivered + failed)) * 100,
  };
};

export const statusLabel = (d: Delivery) => (d.status === 0 ? 'Timed out' : String(d.status));
export const latencyLabel = (ms: number) => (ms >= 10_000 ? `${ms / 1000} s` : `${ms} ms`);
export const maskSecret = (secret: string) => `${secret.slice(0, 11)}••••${secret.slice(-4)}`;
export const newEndpointSecret = (id: string) =>
  `${demoSecret(`${id.replace('-', '')}0c7a51e9d3f2b84`)}`.slice(0, 27);

export const URL_OK = /^https:\/\/[^\s/]+\.[^\s/]+/u;

const encoder = new TextEncoder();
const toHex = (bytes: Uint8Array): string =>
  globalThis.Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** The HMAC-SHA-256 of `message` under `secret`, as lowercase hex, from `crypto.subtle`. */
export const hmacSha256Hex = (secret: string, message: string): Effect.Effect<string, unknown> =>
  Effect.tryPromise({
    try: async () => {
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      return toHex(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message))));
    },
    catch: (cause) => cause,
  });

export const deliveryHeaders = (
  d: Delivery,
  v1: string | undefined,
): {
  readonly rows: ReadonlyArray<readonly [string, string]>;
  readonly fullText: string;
} => {
  const signature = `t=${stamp(d)},v1=${v1 ?? ''}`;
  let sigDisplay = signature;
  if (v1 === undefined) {
    sigDisplay = 'signing';
  } else if (v1 !== '') {
    sigDisplay = `t=${stamp(d)},v1=${v1.slice(0, 4)}${'•'.repeat(8)}`;
  }
  const rows: ReadonlyArray<readonly [string, string]> = [
    ['Content-Type', 'application/json'],
    ['User-Agent', 'Fernhill-Webhooks/2.4'],
    ['Fernhill-Event', d.event],
    ['Fernhill-Attempt', String(d.attempt)],
    ['Fernhill-Signature', sigDisplay],
  ];
  const fullText = rows
    .map(([k, v]) => `${k}: ${k === 'Fernhill-Signature' ? signature : v}`)
    .join('\n');
  return { rows, fullText };
};
