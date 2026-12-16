import * as BlockEnvVariablesData from '@repo/design-system/ui/block-env-variables-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

type ReadableFile = {
  readonly name: string;
  readonly slice: (start?: number, end?: number) => { readonly text: () => Promise<string> };
};

const ReadableFileSchema = Schema.declare(
  (input: unknown): input is ReadableFile =>
    typeof input === 'object' &&
    input !== null &&
    'name' in input &&
    typeof input.name === 'string' &&
    'slice' in input &&
    typeof input.slice === 'function',
);

export const BlockEnvVariablesMessage = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  PickedTab: { value: Schema.String },
  Revealed: { key: Schema.String },
  ToggledEnv: { key: Schema.String, env: Schema.String, on: Schema.Boolean },
  OpenedEdit: { key: Schema.String },
  TypedEdit: { value: Schema.String },
  ClosedEdit: {},
  SavedEdit: {},
  ToggledCompare: { key: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  TypedAddKey: { value: Schema.String },
  TypedAddValue: { value: Schema.String },
  SetAddSensitive: { on: Schema.Boolean },
  SetAddEnv: { env: Schema.String, on: Schema.Boolean },
  SubmittedAdd: {},
  OpenedImport: {},
  ClosedImport: {},
  TypedImport: { value: Schema.String },
  PickedImportEnv: { value: Schema.String },
  ChoseFiles: { files: Schema.Array(ReadableFileSchema) },
  FileRead: { name: Schema.String, text: Schema.String },
  FileFailed: { name: Schema.String },
  Imported: {},
});

const Message = BlockEnvVariablesMessage;

const ReadEnvFile = Command.make(
  'EnvReadFile',
  { args: { file: ReadableFileSchema }, mode: 'switch' },
  ({ file }) =>
    Effect.tryPromise(() => file.slice(0, 256 * 1024).text()).pipe(
      Effect.match({
        onSuccess: (text) => Message.FileRead({ name: file.name, text }),
        onFailure: () => Message.FileFailed({ name: file.name }),
      }),
    ),
);

export const BlockEnvVariablesModel = Schema.Struct({
  vars: Schema.Array(BlockEnvVariablesData.EnvVariable),
  prints: Schema.Record(Schema.String, Schema.String),
  tab: Schema.String,
  query: Schema.String,
  revealed: Schema.Array(Schema.String),
  editing: Schema.String,
  editValue: Schema.String,
  compareOpen: Schema.String,
  adding: Schema.Boolean,
  addKey: Schema.String,
  addValue: Schema.String,
  addSensitive: Schema.Boolean,
  addEnvs: Schema.Array(Schema.String),
  addError: Schema.String,
  importing: Schema.Boolean,
  importText: Schema.String,
  importEnv: Schema.String,
  importNote: Schema.String,
  notice: Schema.String,
});

export type BlockEnvVariablesModel = typeof BlockEnvVariablesModel.Type;

export const blockEnvVariablesSpec = {
  name: 'DesignSystemBlockEnvVariables',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockEnvVariablesModel,
  message: Message,
} as const;

const definition = Component.define(blockEnvVariablesSpec);

const state = {
  init: definition.init(() => ({
    vars: BlockEnvVariablesData.INITIAL_ENV_VARS,
    prints: BlockEnvVariablesData.envFingerprintAll(BlockEnvVariablesData.INITIAL_ENV_VARS, {}),
    tab: 'variables',
    query: '',
    revealed: [],
    editing: '',
    editValue: '',
    compareOpen: '',
    adding: false,
    addKey: '',
    addValue: '',
    addSensitive: false,
    addEnvs: ['dev', 'prev', 'prod'],
    addError: '',
    importing: false,
    importText: '',
    importEnv: 'dev',
    importNote: '',
    notice: '',
  })),
  update: definition.update({
    Searched: ($, { value }) => $.evolve({ query: value }),
    PickedTab: ($, { value }) => $.evolve({ tab: value }),
    Revealed: ($, { key }) =>
      $.evolve({
        revealed: $.model.revealed.includes(key)
          ? $.model.revealed.filter((k) => k !== key)
          : [...$.model.revealed, key],
      }),
    ToggledEnv: ($, { key, env, on }) => {
      const vars = $.model.vars.map((v) => {
        if (v.key !== key) {
          return v;
        }
        const values = on
          ? { ...v.values, [env]: BlockEnvVariablesData.envFirstValue(v) }
          : Object.fromEntries(Object.entries(v.values).filter(([k]) => k !== env));
        return { ...v, values, updated: BlockEnvVariablesData.envAgo({}) };
      });
      return $.evolve({
        vars,
        prints: BlockEnvVariablesData.envFingerprintAll(vars, $.model.prints),
        notice: `${key} ${on ? 'is now set in' : 'was removed from'} ${BlockEnvVariablesData.ENVS.find((e) => e.id === env)?.label ?? env}.`,
      });
    },
    OpenedEdit: ($, { key }) => $.evolve({ editing: key, editValue: '' }),
    TypedEdit: ($, { value }) => $.evolve({ editValue: value }),
    ClosedEdit: ($) => $.evolve({ editing: '', editValue: '' }),
    SavedEdit: ($) => {
      const key = $.model.editing;
      const v = $.model.vars.find((x) => x.key === key);
      if (v === undefined || (v.sensitive && $.model.editValue === '')) {
        return $.model;
      }
      const vars = $.model.vars.map((x) =>
        x.key === key
          ? {
              ...x,
              values: Object.fromEntries(
                BlockEnvVariablesData.envSetIn(x).map((e) => [e, $.model.editValue]),
              ),
              updated: BlockEnvVariablesData.envAgo({}),
            }
          : x,
      );
      return $.evolve({
        vars,
        prints: BlockEnvVariablesData.envFingerprintAll(vars, $.model.prints),
        editing: '',
        editValue: '',
        notice: `${key} saved in every environment it is set in.`,
      });
    },
    ToggledCompare: ($, { key }) =>
      $.evolve({ compareOpen: $.model.compareOpen === key ? '' : key }),
    OpenedAdd: ($) => $.evolve({ adding: true, importing: false, addError: '' }),
    ClosedAdd: ($) =>
      $.evolve({
        adding: false,
        addKey: '',
        addValue: '',
        addSensitive: false,
        addEnvs: ['dev', 'prev', 'prod'],
        addError: '',
      }),
    TypedAddKey: ($, { value }) =>
      $.evolve({ addKey: value.toUpperCase().replaceAll(/\s+/gu, '_'), addError: '' }),
    TypedAddValue: ($, { value }) => $.evolve({ addValue: value, addError: '' }),
    SetAddSensitive: ($, { on }) => $.evolve({ addSensitive: on }),
    SetAddEnv: ($, { env, on }) =>
      $.evolve({
        addEnvs: on
          ? [...$.model.addEnvs.filter((e) => e !== env), env]
          : $.model.addEnvs.filter((e) => e !== env),
        addError: '',
      }),
    SubmittedAdd: ($) => {
      const key = $.model.addKey.trim();
      if (!BlockEnvVariablesData.ENV_NAME_RE.test(key)) {
        return $.evolve({
          addError: 'Use capitals, digits and underscores, such as CLINIC_TIMEZONE.',
        });
      }
      if ($.model.vars.some((v) => v.key === key)) {
        return $.evolve({ addError: `${key} already exists. Edit it from the list.` });
      }
      if ($.model.addEnvs.length === 0) {
        return $.evolve({ addError: 'Pick at least one environment.' });
      }
      const variable: BlockEnvVariablesData.EnvVariable = {
        key,
        sensitive: $.model.addSensitive,
        owner: 'Priya Natarajan',
        updated: BlockEnvVariablesData.envAgo({}),
        values: Object.fromEntries($.model.addEnvs.map((e) => [e, $.model.addValue])),
      };
      const vars = [...$.model.vars, variable];
      return $.evolve({
        vars,
        prints: BlockEnvVariablesData.envFingerprintAll(vars, $.model.prints),
        adding: false,
        addKey: '',
        addValue: '',
        addSensitive: false,
        addEnvs: ['dev', 'prev', 'prod'],
        addError: '',
        notice: `${key} added.`,
      });
    },
    OpenedImport: ($) =>
      $.evolve({ importing: true, adding: false, importText: $.model.importText, importNote: '' }),
    ClosedImport: ($) => $.evolve({ importing: false, importText: '', importNote: '' }),
    TypedImport: ($, { value }) => $.evolve({ importText: value, importNote: '' }),
    PickedImportEnv: ($, { value }) => $.evolve({ importEnv: value }),
    ChoseFiles: ($, { files }) => {
      const file = files[0];
      return file === undefined
        ? $.model
        : $.evolve({ importNote: `Reading ${file.name}…` }).run(ReadEnvFile.make({ file }));
    },
    FileRead: ($, { name, text }) => $.evolve({ importText: text, importNote: `Loaded ${name}.` }),
    FileFailed: ($, { name }) => $.evolve({ importNote: `Could not read ${name}.` }),
    Imported: ($) => {
      const env = $.model.importEnv;
      const entries = BlockEnvVariablesData.parseEnv($.model.importText).filter(
        (e) => e.problem === null,
      );
      if (entries.length === 0) {
        return $.model;
      }
      const vars = [...$.model.vars];
      for (const e of entries) {
        const at = vars.findIndex((v) => v.key === e.key);
        const existing = at === -1 ? undefined : vars[at];
        if (existing === undefined) {
          vars.push({
            key: e.key,
            sensitive: false,
            owner: 'Priya Natarajan',
            updated: BlockEnvVariablesData.envAgo({}),
            values: { [env]: e.value },
          });
        } else {
          vars[at] = {
            ...existing,
            values: { ...existing.values, [env]: e.value },
            updated: BlockEnvVariablesData.envAgo({}),
          };
        }
      }
      const label = BlockEnvVariablesData.ENVS.find((x) => x.id === env)?.label ?? env;
      return $.evolve({
        vars,
        prints: BlockEnvVariablesData.envFingerprintAll(vars, $.model.prints),
        importing: false,
        importText: '',
        importNote: '',
        notice: `Imported ${entries.length} ${entries.length === 1 ? 'key' : 'keys'} into ${label}.`,
      });
    },
  }),
};

type Update = Component.Update<
  typeof blockEnvVariablesSpec.model.Type,
  typeof Message.Type,
  never,
  typeof blockEnvVariablesSpec.props.Type
>;
const blockEnvVariablesStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export const blockEnvVariablesView = (model: BlockEnvVariablesModel) => {
  const q = model.query.trim().toLowerCase();
  const shown = model.vars.filter((v) => q === '' || v.key.toLowerCase().includes(q));
  const parsed = BlockEnvVariablesData.parseEnv(model.importText);
  const ready = parsed.filter((e) => e.problem === null);
  const envLabel = BlockEnvVariablesData.ENVS.find((e) => e.id === model.importEnv)?.label ?? '';
  return { shown, parsed, ready, envLabel };
};

type BlockEnvVariablesStateUpdate = Component.Update<
  typeof blockEnvVariablesSpec.model.Type,
  typeof blockEnvVariablesSpec.message.Type,
  never,
  typeof blockEnvVariablesSpec.props.Type
>;

export const blockEnvVariablesState = {
  ...blockEnvVariablesStateRaw,
  update: ($: BlockEnvVariablesStateUpdate, message: typeof blockEnvVariablesSpec.message.Type) =>
    blockEnvVariablesStateRaw.update($, message),
};
