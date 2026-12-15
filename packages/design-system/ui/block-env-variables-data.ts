import * as BlockDomainVerifyData from '@repo/design-system/ui/block-domain-verify-data';
import { Schema } from 'effect';

const ENV_SAMPLE_NOW = Date.UTC(2026, 10, 11, 14, 40, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const envAgo = (parts: {
  readonly days?: number;
  readonly hours?: number;
  readonly minutes?: number;
}): number =>
  ENV_SAMPLE_NOW -
  (parts.days ?? 0) * DAY -
  (parts.hours ?? 0) * HOUR -
  (parts.minutes ?? 0) * MINUTE;

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`;

export const envRelativeTime = (then: number, now: number = ENV_SAMPLE_NOW): string => {
  const span = Math.max(0, now - then);
  if (span < MINUTE) {
    return 'just now';
  }
  if (span < HOUR) {
    return `${plural(Math.floor(span / MINUTE), 'minute')} ago`;
  }
  if (span < DAY) {
    return `${plural(Math.floor(span / HOUR), 'hour')} ago`;
  }
  const days = Math.floor(span / DAY);
  if (days === 1) {
    return 'yesterday';
  }
  if (days < 14) {
    return `${plural(days, 'day')} ago`;
  }
  if (days < 30) {
    return `${plural(Math.floor(days / 7), 'week')} ago`;
  }
  if (days < 365) {
    return `${plural(Math.max(1, Math.floor(days / 30)), 'month')} ago`;
  }
  return `${plural(Math.floor(days / 365), 'year')} ago`;
};

export type EnvEntry = {
  readonly key: string;
  readonly value: string;
  readonly line: number;
  readonly problem: 'name' | 'syntax' | 'duplicate' | null;
};

export const ENV_NAME_RE = /^[A-Z_][A-Z0-9_]*$/u;

const unescapeDouble = (text: string): string =>
  text.replaceAll(/\\(.)/gu, (_, c: string) => {
    if (c === 'n') {
      return '\n';
    }
    if (c === 't') {
      return '\t';
    }
    if (c === 'r') {
      return '\r';
    }
    return c;
  });

/** Parses dotenv text into entries with validation problems marked. */
export const parseEnv = (text: string): ReadonlyArray<EnvEntry> => {
  const lines = text.replace(/^\uFEFF/u, '').split(/\r?\n/u);
  const out: EnvEntry[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }
    const body = trimmed.replace(/^export\s+/u, '');
    const eq = body.indexOf('=');
    const start = i + 1;
    if (eq === -1) {
      out.push({ key: body, value: '', line: start, problem: 'syntax' });
      continue;
    }
    const key = body.slice(0, eq).trim();
    let rest = body.slice(eq + 1).trimStart();
    let value: string;
    if (rest.startsWith('"')) {
      let acc = rest.slice(1);
      let close = -1;
      for (;;) {
        close = -1;
        for (let c = 0; c < acc.length; c++) {
          if (acc[c] === '\\') {
            c++;
          } else if (acc[c] === '"') {
            close = c;
            break;
          }
        }
        if (close >= 0 || i + 1 >= lines.length) {
          break;
        }
        i++;
        acc += `\n${lines[i] ?? ''}`;
      }
      value = unescapeDouble(close >= 0 ? acc.slice(0, close) : acc);
    } else if (rest.startsWith("'")) {
      const close = rest.indexOf("'", 1);
      value = close === -1 ? rest.slice(1) : rest.slice(1, close);
    } else {
      rest = rest.replace(/\s+#.*$/u, '');
      value = rest.trim();
    }
    let problem: EnvEntry['problem'] = null;
    if (!ENV_NAME_RE.test(key)) {
      problem = 'name';
    } else if (seen.has(key)) {
      problem = 'duplicate';
    }
    if (problem === null) {
      seen.add(key);
    }
    out.push({ key, value, line: start, problem });
  }
  return out;
};

export const ENVS = [
  { id: 'dev', label: 'Development', short: 'Dev' },
  { id: 'prev', label: 'Preview', short: 'Prev' },
  { id: 'prod', label: 'Production', short: 'Prod' },
] as const;

export type EnvId = (typeof ENVS)[number]['id'];

export const EnvVariable = Schema.Struct({
  key: Schema.String,
  sensitive: Schema.Boolean,
  owner: Schema.String,
  updated: Schema.Number,
  values: Schema.Record(Schema.String, Schema.String),
});

export type EnvVariable = typeof EnvVariable.Type;

export const INITIAL_ENV_VARS: ReadonlyArray<EnvVariable> = [
  {
    key: 'DATABASE_URL',
    sensitive: true,
    owner: 'Priya Natarajan',
    updated: envAgo({ days: 3 }),
    values: {
      dev: 'postgres://dev:dev@db.dev.fernhill.test/booking',
      prev: 'postgres://app:7xk2@db.preview.fernhill.test/booking',
      prod: 'postgres://app:q81m@db.fernhill.test/booking',
    },
  },
  {
    key: 'BOOKING_PAGE_URL',
    sensitive: false,
    owner: 'Tom Okafor',
    updated: envAgo({ days: 14 }),
    values: {
      dev: 'https://book.dev.fernhill.test',
      prev: 'https://book.preview.fernhill.test',
      prod: 'https://book.fernhill.test',
    },
  },
  {
    key: 'REMINDER_HOURS_BEFORE',
    sensitive: false,
    owner: 'Ana Ruiz',
    updated: envAgo({ days: 33 }),
    values: { dev: '24', prev: '24', prod: '24' },
  },
  {
    key: 'SMS_SENDER_KEY',
    sensitive: true,
    owner: 'Priya Natarajan',
    updated: envAgo({ days: 5 }),
    values: { prev: 'sk_test_91f3ac20', prod: 'sk_live_5be07d44' },
  },
  {
    key: 'SLOT_LENGTH_MINUTES',
    sensitive: false,
    owner: 'Tom Okafor',
    updated: envAgo({ days: 1 }),
    values: { dev: '20', prev: '30', prod: '30' },
  },
  {
    key: 'FEATURE_WAITLIST',
    sensitive: false,
    owner: 'Ana Ruiz',
    updated: envAgo({ hours: 4 }),
    values: { dev: 'true', prev: 'true' },
  },
];

export const envFirstValue = (v: EnvVariable): string =>
  ENVS.map((e) => v.values[e.id]).find((x) => x !== undefined) ?? '';

export const envSetIn = (v: EnvVariable): ReadonlyArray<EnvId> =>
  ENVS.filter((e) => v.values[e.id] !== undefined).map((e) => e.id);

export const envDiffers = (v: EnvVariable): boolean =>
  new Set(ENVS.map((e) => v.values[e.id])).size > 1;

export const envFingerprintAll = (
  vars: ReadonlyArray<EnvVariable>,
  existing: Readonly<globalThis.Record<string, string>>,
): globalThis.Record<string, string> => {
  const next: globalThis.Record<string, string> = { ...existing };
  for (const v of vars) {
    for (const e of ENVS) {
      const val = v.values[e.id];
      if (val !== undefined && next[val] === undefined) {
        next[val] = BlockDomainVerifyData.sha256HexSync(val).slice(0, 6);
      }
    }
  }
  return next;
};

export const envPrintsOrder = (v: EnvVariable): ReadonlyArray<string> => {
  const order: string[] = [];
  for (const e of ENVS) {
    const value = v.values[e.id];
    if (value !== undefined && !order.includes(value)) {
      order.push(value);
    }
  }
  return order;
};

export const SAMPLE_ENV_TEXT = `# Copied from the clinic's old server
CHECKIN_KIOSK_PIN_LENGTH=4
export MAX_BOOKINGS_PER_DAY="40"
max-waitlist=12
MAX_BOOKINGS_PER_DAY=45   # a second copy
SLOT_LENGTH_MINUTES='30'
`;

export const envProblemNote = (e: EnvEntry, exists: boolean): string => {
  if (e.problem === 'name') {
    return 'Not a valid name. Use capitals, digits and underscores.';
  }
  if (e.problem === 'syntax') {
    return 'No = sign on this line.';
  }
  if (e.problem === 'duplicate') {
    return 'Appears twice. The first one is kept.';
  }
  return exists ? 'Already set. The new value replaces it.' : '';
};
