import { Predicate, Schema } from 'effect';

/** Fixed sample clock: 11 Nov 2026, 14:40 UTC. */
export const SAMPLE_NOW = Date.UTC(2026, 10, 11, 14, 40, 0);
export const TRANSMIT_MS = 420;
export const RETRY_MS = 750;

/** The sample signing secret. The block masks all but its last four characters. */
export const TESTER_SECRET = ['whsec', 'test', 'a81c5e07d2b43f9a'].join('_');
export const TESTER_MASKED = 'whsec_test_••••••••••••3f9a';
export const DEFAULT_ENDPOINT = 'https://desk.harbour-clinic.example/hooks/fernhill-bookings';
const HOST = 'desk.harbour-clinic.example';

export const EVENTS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: 'booking.created', label: 'booking.created' },
  { value: 'booking.cancelled', label: 'booking.cancelled' },
  { value: 'patient.updated', label: 'patient.updated' },
  { value: 'visit.checked_in', label: 'visit.checked_in' },
];

export const TEMPLATES: Readonly<globalThis.Record<string, string>> = {
  'booking.created': `{
  "id": "evt_test_7Hq2mKd91",
  "type": "booking.created",
  "created": 1793111528,
  "livemode": false,
  "data": {
    "booking_id": "bk_test_9032",
    "clinic": "Harbour Street",
    "practitioner": "Dr Lena Moss",
    "starts_at": "2026-11-02T09:30:00Z",
    "status": "confirmed"
  }
}`,
  'booking.cancelled': `{
  "id": "evt_test_2Nf8aPw04",
  "type": "booking.cancelled",
  "created": 1793111611,
  "livemode": false,
  "data": {
    "booking_id": "bk_test_9032",
    "clinic": "Harbour Street",
    "reason": "rescheduled",
    "status": "cancelled"
  }
}`,
  'patient.updated': `{
  "id": "evt_test_5Tc1vBx37",
  "type": "patient.updated",
  "created": 1793111702,
  "livemode": false,
  "data": {
    "patient_id": "pt_test_4417",
    "changed": ["phone", "preferred_name"]
  }
}`,
  'visit.checked_in': `{
  "id": "evt_test_9Kd6yQr58",
  "type": "visit.checked_in",
  "created": 1793111790,
  "livemode": false,
  "data": {
    "visit_id": "vs_test_1208",
    "clinic": "Harbour Street",
    "checked_in_at": "2026-11-02T09:24:41Z"
  }
}`,
};

export const TesterDelivery = Schema.Struct({
  id: Schema.String,
  status: Schema.Number,
  event: Schema.String,
  at: Schema.Number,
  ms: Schema.Number,
  retrying: Schema.Boolean,
});
export type TesterDelivery = typeof TesterDelivery.Type;

const at = (h: number, m: number, s: number): number => Date.UTC(2026, 10, 11, h, m, s);

export const INITIAL_DELIVERIES: ReadonlyArray<TesterDelivery> = [
  { id: 'd1', status: 200, event: 'booking.created', at: at(14, 32, 9), ms: 184, retrying: false },
  { id: 'd2', status: 500, event: 'patient.updated', at: at(14, 11, 42), ms: 412, retrying: false },
  { id: 'd3', status: 200, event: 'visit.checked_in', at: at(13, 57, 19), ms: 96, retrying: false },
];

export const TesterAnswer = Schema.Struct({
  status: Schema.Number,
  statusText: Schema.String,
  ms: Schema.Number,
  verified: Schema.Boolean,
  body: Schema.String,
  headers: Schema.Array(Schema.Struct({ k: Schema.String, v: Schema.String })),
  request: Schema.String,
  signature: Schema.String,
});
export type TesterAnswer = typeof TesterAnswer.Type;

export type CheckedJson =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: string };

export const checkJson = (text: string): CheckedJson => {
  if (text.trim() === '') {
    return { ok: false, error: 'Add a JSON payload to send.' };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const raw = error instanceof Error ? error.message : 'Not valid JSON.';
    return {
      ok: false,
      error: raw.replace(/^JSON\.parse: /u, '').replace(/\s+in JSON at position/u, ' at position'),
    };
  }
};

export const endpointOk = (url: string): boolean =>
  /^https?:\/\/[^\s/]+\.[^\s/]+/u.test(url.trim());

export const pathOf = (url: string): string => {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return '/';
  }
};

export const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return HOST;
  }
};

const encoder = new TextEncoder();
export const byteLength = (text: string): number => encoder.encode(text).length;

/** Seconds since the epoch of the nth send, on the block's fixed clock. */
export const stampOf = (sends: number): number => Math.floor(SAMPLE_NOW / 1000) + 37 * (sends + 1);

export const STATUS_TEXT: Readonly<globalThis.Record<number, string>> = {
  200: 'OK',
  400: 'Bad Request',
  422: 'Unprocessable Content',
  500: 'Internal Server Error',
};

export const readStringField = (value: unknown, key: string): string | undefined => {
  if (!Predicate.isObject(value) || !Predicate.hasProperty(value, key)) {
    return undefined;
  }
  const prop = value[key];
  return typeof prop === 'string' ? prop : undefined;
};

/** What the simulated endpoint answers for this request. */
export const decide = (
  url: string,
  parsed: unknown,
  verified: boolean,
): { readonly status: number; readonly body: unknown } => {
  if (!verified) {
    return { status: 400, body: { error: 'signature_mismatch' } };
  }
  if (pathOf(url).includes('/fail')) {
    return { status: 500, body: { error: 'internal_error' } };
  }
  const type = readStringField(parsed, 'type');
  if (type === undefined) {
    return { status: 400, body: { error: 'missing_type' } };
  }
  if (!EVENTS.some((e) => e.value === type)) {
    return { status: 422, body: { error: 'unknown_event', type } };
  }
  const id = readStringField(parsed, 'id') ?? null;
  return { status: 200, body: { received: true, verified: true, id } };
};

export const failedCount = (ds: ReadonlyArray<TesterDelivery>): number =>
  ds.filter((d) => d.status >= 300).length;
