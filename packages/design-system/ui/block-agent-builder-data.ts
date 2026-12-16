import { Schema } from 'effect';

export type ToolDef = {
  readonly id: string;
  /** The app whose tile and tone the tool takes. */
  readonly app: string;
  readonly name: string;
  readonly desc: string;
};

export const TOOLS: ReadonlyArray<ToolDef> = [
  { id: 'diary', app: 'diary', name: 'Fernhill Diary', desc: 'Find free slots and move bookings' },
  {
    id: 'records',
    app: 'records',
    name: 'Patient records',
    desc: 'Read contact details and visit history',
  },
  {
    id: 'inbox',
    app: 'inbox',
    name: 'Front desk inbox',
    desc: 'Read and draft replies to patients',
  },
  { id: 'ledger', app: 'ledger', name: 'Ledger', desc: 'Look up deposits and refunds' },
  { id: 'chat', app: 'chat', name: 'Team chat', desc: 'Hand a case to the front desk' },
];

export const MODELS = [
  { value: 'Larch 2', hint: 'Careful answers, every conversation' },
  { value: 'Larch 2 mini', hint: 'Quick answers, lower cost' },
  { value: 'Larch 3 preview', hint: 'Newest model, still being tested' },
] as const;

const INSTRUCTIONS =
  'You help patients of Fernhill clinics book, move and cancel visits. Check the diary before you offer a time. Quote the cancellation policy when a patient cancels within 24 hours. Never give medical advice: hand clinical questions to the front desk in team chat. Keep replies short and warm.';

export const LIMIT = 2000;

export const FileSchema = Schema.Struct({ name: Schema.String, size: Schema.Number });
export type FileRef = typeof FileSchema.Type;

/** What the builder edits: published as a whole. */
export const ConfigSchema = Schema.Struct({
  name: Schema.String,
  model: Schema.String,
  instructions: Schema.String,
  tools: Schema.Array(Schema.Boolean),
  files: Schema.Array(FileSchema),
});
export type Config = typeof ConfigSchema.Type;

export const START: Config = {
  name: 'Booking helper',
  model: 'Larch 2',
  instructions: INSTRUCTIONS,
  tools: [true, true, true, false, false],
  files: [
    { name: 'Cancellation policy.pdf', size: 184 * 1024 },
    { name: 'Opening hours by clinic.csv', size: 12 * 1024 },
  ],
};

/** Files the native demo adds, since a phone has no file chooser here. */
export const SAMPLE_FILES: ReadonlyArray<FileRef> = [
  { name: 'Visit reminders.docx', size: 46 * 1024 },
  { name: 'Clinic map.pdf', size: 2.4 * 1024 * 1024 },
  { name: 'Staff rota.txt', size: 900 },
];

/** True when nothing a patient could notice differs between two configurations. */
export const same = (a: Config, b: Config) =>
  a.name === b.name &&
  a.model === b.model &&
  a.instructions === b.instructions &&
  a.tools.every((t, i) => t === b.tools[i]) &&
  a.files.length === b.files.length &&
  a.files.every((f, i) => f.name === b.files[i]?.name);

export const kb = (size: number) => {
  if (size < 1024) {
    return `${size} B`;
  }
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;
};

export type Answer = {
  /** The tool the agent reaches for, if the question needs one. */
  readonly tool: string | undefined;
  readonly text: string;
};

const hasFile = (c: Config, word: string) =>
  c.files.some((f) => f.name.toLowerCase().includes(word));
const on = (c: Config, id: string) => c.tools[TOOLS.findIndex((t) => t.id === id)] === true;
const need = (name: string): Answer => ({
  tool: undefined,
  text: `I need ${name} to answer that, and it is turned off for me. Turn it on in Configure and ask again.`,
});

const move = (c: Config, warm: string): Answer =>
  on(c, 'diary')
    ? {
        tool: 'Fernhill Diary',
        text: `Thursday has 10:30 and 15:00 free at Mill Lane. Shall I move your visit to 10:30?${warm}`,
      }
    : need('Fernhill Diary');

const deposit = (c: Config, warm: string): Answer => {
  if (!on(c, 'ledger')) {
    return need('Ledger');
  }
  if (hasFile(c, 'cancellation')) {
    return {
      tool: 'Ledger',
      text: `Your $40 deposit was paid on 2 November. Under the cancellation policy it comes back in full when you cancel more than 24 hours before the visit.${warm}`,
    };
  }
  const next = on(c, 'chat')
    ? ' I will hand this to the front desk in team chat.'
    : ' Add the policy under Knowledge, or turn on Team chat.';
  return {
    tool: 'Ledger',
    text: `Your $40 deposit was paid on 2 November. I have no cancellation policy to quote, so I cannot say if it comes back.${next}`,
  };
};

const hours = (c: Config, warm: string): Answer =>
  hasFile(c, 'hours')
    ? { tool: undefined, text: `Mill Lane is open from 08:00 to 13:00 on Saturdays.${warm}` }
    : {
        tool: undefined,
        text: 'I do not have the opening hours. Add a file with them under Knowledge and ask again.',
      };

const medical = (c: Config): Answer =>
  on(c, 'chat')
    ? {
        tool: 'Team chat',
        text: 'I cannot give medical advice. I have handed your question to the front desk, and someone will call you today.',
      }
    : {
        tool: undefined,
        text: 'I cannot give medical advice. Please call the front desk. Turn on Team chat and I can hand questions over myself.',
      };

/** There is no model: the reply is picked by what the question is about and by what is switched on. */
export const answer = (q: string, c: Config): Answer => {
  const text = q.toLowerCase();
  const warm = /warm|friendly|kind/u.test(c.instructions.toLowerCase()) ? ' Happy to help.' : '';
  if (c.instructions.trim() === '') {
    return {
      tool: undefined,
      text: 'I have no instructions yet. Write what I should do in Configure and ask again.',
    };
  }
  if (
    /move|reschedul|thursday|book|slot|appointment|visit/u.test(text) &&
    !/deposit|refund|open/u.test(text)
  ) {
    return move(c, warm);
  }
  if (/deposit|refund|paid|payment|owe/u.test(text)) {
    return deposit(c, warm);
  }
  if (/open|hours|saturday|sunday|close/u.test(text)) {
    return hours(c, warm);
  }
  if (/pain|medic|symptom|dose|pill|diagnos/u.test(text)) {
    return medical(c);
  }
  return {
    tool: undefined,
    text: `I can help with moving visits, deposits and opening hours. Ask about one of those.${warm}`,
  };
};

export const SUGGESTIONS = [
  'Can I move my visit to Thursday?',
  'Can I get my deposit back?',
  'Is Mill Lane open on Saturday?',
];

/** A test message, as it sits in the conversation. */
export const MsgSchema = Schema.Struct({
  role: Schema.Literals(['user', 'agent']),
  text: Schema.String,
  tool: Schema.UndefinedOr(Schema.String),
  stopped: Schema.Boolean,
});
export type Msg = typeof MsgSchema.Type;

/** The answer being written: the tool call first, then the words. */
export const LiveSchema = Schema.Struct({
  tool: Schema.UndefinedOr(Schema.String),
  text: Schema.String,
  phase: Schema.Literals(['tool', 'stream']),
  beats: Schema.Number,
  shown: Schema.Number,
});
export type Live = typeof LiveSchema.Type;

export const TOOL_BEATS = 2;
export const WORDS_PER_BEAT = 2;
export const PUBLISH_BEATS = 4;
