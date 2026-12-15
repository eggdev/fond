import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { Schema } from 'effect';

export type Version = {
  readonly n: number;
  readonly title: string;
  readonly saved: string;
  readonly system: string;
  readonly user: string;
};

export const VersionSchema = Schema.Struct({
  n: Schema.Number,
  title: Schema.String,
  saved: Schema.String,
  system: Schema.String,
  user: Schema.String,
});

export const VERSIONS: ReadonlyArray<Version> = [
  {
    n: 4,
    title: 'Adds the room, caps length',
    saved: 'Draft, edited today',
    system:
      "You write short, warm appointment reminders for Fernhill clinics. Use the patient's first name and keep it under 60 words. Never give medical advice.",
    user: 'Remind {{patient_name}} about the visit with {{practitioner}} at {{clinic}} on {{visit_time}}, in {{room}}. Say how to move the booking.',
  },
  {
    n: 3,
    title: 'Adds how to move a booking',
    saved: 'Saved Oct 21',
    system:
      "You write short, friendly appointment reminders for Fernhill clinics. Use the patient's first name. Never give medical advice.",
    user: 'Remind {{patient_name}} about the visit with {{practitioner}} at {{clinic}} on {{visit_time}}. Say how to move the booking.',
  },
  {
    n: 2,
    title: 'Names the practitioner',
    saved: 'Saved Oct 8',
    system:
      "You write appointment reminders for Fernhill clinics. Use the patient's first name. Never give medical advice.",
    user: 'Remind {{patient_name}} about the visit with {{practitioner}} at {{clinic}} on {{visit_time}}.',
  },
  {
    n: 1,
    title: 'First reminder',
    saved: 'Saved Sep 30',
    system: 'You write appointment reminders for Fernhill clinics.',
    user: 'Remind {{patient_name}} about the visit at {{clinic}}.',
  },
];

const VARIABLES = ['patient_name', 'practitioner', 'clinic', 'visit_time', 'room'] as const;

export type Values = Readonly<globalThis.Record<string, string>>;

export const CASES: ReadonlyArray<{ readonly label: string; readonly values: Values }> = [
  {
    label: 'Morning physio',
    values: {
      patient_name: 'Ines Moreau',
      practitioner: 'Dr. Amara Osei',
      clinic: 'Harbour Street',
      visit_time: 'Thursday at 9:15',
      room: 'Room 3',
    },
  },
  {
    label: 'Child check-up',
    values: {
      patient_name: 'Tomas Lindqvist',
      practitioner: 'Nurse Priya Raman',
      clinic: 'Mill Lane',
      visit_time: 'Monday at 16:40',
      room: 'the family suite',
    },
  },
  {
    label: 'Knee follow-up',
    values: {
      patient_name: 'Priya Nair',
      practitioner: 'Dr. Tomas Varga',
      clinic: 'Harbour Street',
      visit_time: 'Friday at 11:40',
      room: 'Room 2',
    },
  },
];

/** The variables in `text`, in order, each once. */
export const variablesIn = (text: string): ReadonlyArray<string> => [
  ...new Set([...text.matchAll(/\{\{(\w+)\}\}/gu)].map((m) => m[1] ?? '')),
];

/** A rough token count: a token is about four characters. */
export const tokensOf = (v: Version) => Math.ceil((v.system.length + v.user.length) / 4);

/** The sample reply: the user prompt's variables filled into a fixed reminder. */
export const replyFor = (version: Version, values: Values): string => {
  const given = (name: string) =>
    version.user.includes(`{{${name}}}`) || version.system.includes(`{{${name}}}`)
      ? (values[name] ?? '').trim()
      : '';
  const first = given('patient_name').split(/\s+/u)[0] ?? '';
  const bits = [
    `Hello ${first === '' ? 'there' : first}, a quick reminder of your visit`,
    given('practitioner') === '' ? '' : ` with ${given('practitioner')}`,
    given('clinic') === '' ? '' : ` at ${given('clinic')}`,
    given('visit_time') === '' ? '' : ` on ${given('visit_time')}`,
    given('room') === '' ? '' : `, in ${given('room')}`,
    '.',
  ];
  const move = /move/iu.test(version.user)
    ? ' If you need to move it, reply to this message or use the link in your booking email.'
    : '';
  return `${bits.join('')} Please arrive ten minutes early.${move} See you soon, the Fernhill team.`;
};

export const PROMPT_LEAD = 6;
export const PROMPT_WORD_MS = 42;

/** The `{{partial` being typed at the caret, if any. */
export const braceAt = (
  value: string,
  caret: number,
): { readonly start: number; readonly query: string } | null => {
  const m = /\{\{(\w*)$/u.exec(value.slice(0, caret));
  return m === null ? null : { start: caret - m[0].length, query: m[1] ?? '' };
};

export const optionsFor = (value: string, caret: number): ReadonlyArray<string> => {
  const at = braceAt(value, caret);
  return at === null ? [] : VARIABLES.filter((v) => v.includes(at.query.toLowerCase()));
};

export type DiffPart = { readonly kind: 'same' | 'add' | 'del'; readonly text: string };

const normWord = (s: string) => s.trim();

function buildDiffTable(a: ReadonlyArray<string>, b: ReadonlyArray<string>) {
  const n = a.length;
  const m = b.length;
  const table: number[][] = globalThis.Array.from({ length: n + 1 }, () =>
    globalThis.Array.from({ length: m + 1 }, () => 0),
  );
  for (let i = n - 1; i >= 0; i--) {
    const row = table[i];
    const nextRow = table[i + 1];
    const aItem = a[i] ?? '';
    if (row === undefined || nextRow === undefined) {
      continue;
    }
    for (let j = m - 1; j >= 0; j--) {
      const bItem = b[j] ?? '';
      row[j] =
        normWord(aItem) === normWord(bItem)
          ? (nextRow[j + 1] ?? 0) + 1
          : Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  return table;
}

export const wordDiff = (before: string, after: string): ReadonlyArray<DiffPart> => {
  const a = BlockReplyData.words(before);
  const b = BlockReplyData.words(after);
  const table = buildDiffTable(a, b);
  const parts: DiffPart[] = [];
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = parts.at(-1);
    if (last !== undefined && last.kind === kind) {
      parts[parts.length - 1] = { kind, text: last.text + text };
    } else {
      parts.push({ kind, text });
    }
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const aItem = a[i] ?? '';
    const bItem = b[j] ?? '';
    if (normWord(aItem) === normWord(bItem)) {
      push('same', bItem);
      i++;
      j++;
    } else if ((table[i + 1]?.[j] ?? 0) >= (table[i]?.[j + 1] ?? 0)) {
      push('del', aItem);
      i++;
    } else {
      push('add', bItem);
      j++;
    }
  }
  while (i < a.length) {
    push('del', a[i] ?? '');
    i++;
  }
  while (j < b.length) {
    push('add', b[j] ?? '');
    j++;
  }
  return parts;
};
