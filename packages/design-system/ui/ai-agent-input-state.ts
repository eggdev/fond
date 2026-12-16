import * as AiAgentInputHelpers from '@repo/design-system/ui/ai-agent-input-helpers';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const AiAgentInputPhase = Schema.Literals(['idle', 'enhancing', 'enhanced']);
export type AiAgentInputPhase = typeof AiAgentInputPhase.Type;

export const AiAgentInputNotice = Schema.Literals(['none', 'failed', 'stopped']);
export type AiAgentInputNotice = typeof AiAgentInputNotice.Type;

export const AiAgentInputAttachmentKindSchema = Schema.Literals(['image', 'file']);

export const AiAgentInputAttachmentSchema = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  kind: AiAgentInputAttachmentKindSchema,
});

export const AiAgentInputModelOptionSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  desc: Schema.String,
  context: Schema.String,
});

export const AiAgentInputSkillOptionSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});

export const AiAgentInputMessage = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  SlashClosed: {},
  SlashMoved: { delta: Schema.Number },
  SlashHovered: { index: Schema.Number },
  SlashAccepted: {},
  SlashPicked: { id: Schema.String },
  MenuToggled: {},
  MenuClosed: {},
  SkillsOpened: {},
  SkillsClosed: {},
  SkillsToggled: {},
  ModelHovered: { id: Schema.String },
  ModelPicked: { id: Schema.String },
  SkillPicked: { id: Schema.String },
  SkillRemoved: { id: Schema.String },
  AttachmentAdded: { name: Schema.String, kind: AiAgentInputAttachmentKindSchema },
  AttachmentRemoved: { id: Schema.Number },
  EnhancePressed: {},
  RevertPressed: {},
  StopPressed: {},
  EnhanceSucceeded: { run: Schema.Number, text: Schema.String },
  EnhanceFailed: { run: Schema.Number },
  Submitted: {},
});

export const AiAgentInputEvents = UiSchema.TaggedEnum({
  Submitted: {
    value: Schema.String,
    skills: Schema.Array(Schema.String),
    model: Schema.String,
    attachments: Schema.Array(AiAgentInputAttachmentSchema),
  },
});

export const aiAgentInputSpec = {
  name: 'DesignSystemAiAgentInput',
  props: Schema.Struct({
    instance: Schema.String,
    placeholder: Schema.String,
    models: Schema.Array(AiAgentInputModelOptionSchema),
    skills: Schema.Array(AiAgentInputSkillOptionSchema),
    defaultModel: Schema.String,
    enhanceDelayMs: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    value: Schema.String,
    skills: Schema.Array(Schema.String),
    phase: AiAgentInputPhase,
    notice: AiAgentInputNotice,
    menuOpen: Schema.Boolean,
    skillsOpen: Schema.Boolean,
    hoveredModel: Schema.String,
    model: Schema.String,
    attachments: Schema.Array(AiAgentInputAttachmentSchema),
    nextAttachmentId: Schema.Number,
    slashOpen: Schema.Boolean,
    slashQuery: Schema.String,
    slashIndex: Schema.Number,
    slashKeyboard: Schema.Boolean,
    preValue: Schema.String,
    preSkills: Schema.Array(Schema.String),
    run: Schema.Number,
    prompt: Schema.String,
  }),
  message: AiAgentInputMessage,
  events: AiAgentInputEvents,
} as const;

export type AiAgentInputModel = typeof aiAgentInputSpec.model.Type;
type Props = typeof aiAgentInputSpec.props.Type;
type Update = Component.Update<
  AiAgentInputModel,
  typeof AiAgentInputMessage.Type,
  typeof AiAgentInputEvents.Type,
  Props
>;

const closedSlash = {
  slashOpen: false,
  slashQuery: '',
  slashIndex: 0,
  slashKeyboard: false,
} as const;

const closedMenu = {
  menuOpen: false,
  skillsOpen: false,
  hoveredModel: '',
} as const;

const appendSkill = (skills: ReadonlyArray<string>, id: string): string[] =>
  skills.includes(id) ? [...skills] : [...skills, id];

const applySlashSkill = ($: Update, id: string) =>
  $.evolve({
    value: AiAgentInputHelpers.stripSlashToken($.model.value),
    skills: appendSkill($.model.skills, id),
    notice: 'none',
    ...closedSlash,
  });

const startEnhance = ($: Update) => {
  const { model, props } = $;
  if (!AiAgentInputHelpers.hasPromptContent(model) || model.phase === 'enhancing') {
    return model;
  }
  return $.evolve({
    phase: 'enhancing',
    notice: 'none',
    preValue: model.value,
    preSkills: [...model.skills],
    run: model.run + 1,
    prompt: AiAgentInputHelpers.formatPrompt(model.value, model.skills, props.skills),
    ...closedSlash,
    ...closedMenu,
  });
};

const submitPrompt = ($: Update) => {
  const { model, props } = $;
  if (!AiAgentInputHelpers.hasPromptContent(model) || model.phase === 'enhancing') {
    return model;
  }
  const formatted = AiAgentInputHelpers.formatPrompt(model.value, model.skills, props.skills);
  return $.evolve({
    value: '',
    skills: [],
    attachments: [],
    phase: 'idle',
    notice: 'none',
    ...closedSlash,
    ...closedMenu,
  }).emit(
    AiAgentInputEvents.Submitted({
      value: formatted,
      skills: [...model.skills],
      model: model.model,
      attachments: [...model.attachments],
    }),
  );
};

export const aiAgentInputState = {
  init: (props: Props): AiAgentInputModel => ({
    value: '',
    skills: [],
    phase: 'idle',
    notice: 'none',
    ...closedMenu,
    model: props.defaultModel,
    attachments: [],
    nextAttachmentId: 1,
    ...closedSlash,
    preValue: '',
    preSkills: [],
    run: 0,
    prompt: '',
  }),
  update: {
    Edited: ($: Update, { value }: { readonly value: string }) => {
      const { model } = $;
      const slash = AiAgentInputHelpers.detectSlashToken(value);
      return $.evolve({
        value,
        notice: 'none',
        ...(model.phase === 'enhanced' ? { phase: 'idle' as const } : {}),
        ...(slash.open
          ? {
              slashOpen: true,
              slashQuery: slash.query,
              ...(slash.query === model.slashQuery ? {} : { slashIndex: 0 }),
            }
          : closedSlash),
      });
    },
    SlashClosed: ($: Update) => $.evolve({ ...closedSlash }),
    SlashMoved: ($: Update, { delta }: { readonly delta: number }) => {
      const { model, props } = $;
      const results = AiAgentInputHelpers.filterSlashSkills(props.skills, model.slashQuery);
      if (results.length === 0) {
        return model;
      }
      return $.evolve({
        slashKeyboard: true,
        slashIndex: (model.slashIndex + delta + results.length * 10) % results.length,
      });
    },
    SlashHovered: ($: Update, { index }: { readonly index: number }) =>
      $.evolve({ slashIndex: index, slashKeyboard: false }),
    SlashAccepted: ($: Update) => {
      const { model, props } = $;
      const results = AiAgentInputHelpers.filterSlashSkills(props.skills, model.slashQuery);
      const pick = results[model.slashIndex] ?? results[0];
      return pick === undefined ? model : applySlashSkill($, pick.id);
    },
    SlashPicked: ($: Update, { id }: { readonly id: string }) => applySlashSkill($, id),
    MenuToggled: ($: Update) =>
      $.model.menuOpen ? $.evolve({ ...closedMenu }) : $.evolve({ menuOpen: true }),
    MenuClosed: ($: Update) => $.evolve({ ...closedMenu }),
    SkillsOpened: ($: Update) => $.evolve({ skillsOpen: true }),
    SkillsClosed: ($: Update) => $.evolve({ skillsOpen: false }),
    SkillsToggled: ($: Update) => $.evolve({ skillsOpen: !$.model.skillsOpen }),
    ModelHovered: ($: Update, { id }: { readonly id: string }) => $.evolve({ hoveredModel: id }),
    ModelPicked: ($: Update, { id }: { readonly id: string }) =>
      $.evolve({ model: id, ...closedMenu }),
    SkillPicked: ($: Update, { id }: { readonly id: string }) =>
      $.evolve({
        skills: appendSkill($.model.skills, id),
        notice: 'none',
        ...closedMenu,
      }),
    SkillRemoved: ($: Update, { id }: { readonly id: string }) =>
      $.evolve({ skills: $.model.skills.filter((item) => item !== id) }),
    AttachmentAdded: (
      $: Update,
      { name, kind }: { readonly name: string; readonly kind: 'image' | 'file' },
    ) =>
      $.evolve({
        attachments: [...$.model.attachments, { id: $.model.nextAttachmentId, name, kind }],
        nextAttachmentId: $.model.nextAttachmentId + 1,
        ...closedMenu,
      }),
    AttachmentRemoved: ($: Update, { id }: { readonly id: number }) =>
      $.evolve({
        attachments: $.model.attachments.filter((item) => item.id !== id),
      }),
    EnhancePressed: ($: Update) => startEnhance($),
    RevertPressed: ($: Update) => {
      const { model } = $;
      return model.phase === 'enhanced'
        ? $.evolve({
            phase: 'idle',
            value: model.preValue,
            skills: [...model.preSkills],
          })
        : model;
    },
    StopPressed: ($: Update) => {
      const { model } = $;
      return model.phase === 'enhancing'
        ? $.evolve({
            phase: 'idle',
            notice: 'stopped',
            value: model.preValue,
            skills: [...model.preSkills],
          })
        : model;
    },
    EnhanceSucceeded: (
      $: Update,
      { run, text }: { readonly run: number; readonly text: string },
    ) => {
      const { model } = $;
      return model.phase === 'enhancing' && model.run === run
        ? $.evolve({
            phase: 'enhanced',
            notice: 'none',
            value: text,
            skills: [],
          })
        : model;
    },
    EnhanceFailed: ($: Update, { run }: { readonly run: number }) => {
      const { model } = $;
      return model.phase === 'enhancing' && model.run === run
        ? $.evolve({
            phase: 'idle',
            notice: 'failed',
            value: model.preValue,
            skills: [...model.preSkills],
          })
        : model;
    },
    Submitted: ($: Update) => submitPrompt($),
  },
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: AiAgentInputModel;
    readonly props: Props;
  }) => [
    model.phase === 'enhancing' &&
      Subscription.make(
        'ai-agent-input-enhance',
        [model.run, props.instance] as const,
        ([run, instance]) => {
          const enhancer = AiAgentInputHelpers.resolveAiAgentEnhancer(
            instance,
            props.enhanceDelayMs,
          );
          return Stream.fromEffect(
            Effect.tryPromise({
              try: (signal) => enhancer(model.prompt, signal),
              catch: () => 'failed' as const,
            }).pipe(
              Effect.match({
                onFailure: () => AiAgentInputMessage.EnhanceFailed({ run }),
                onSuccess: (text) => AiAgentInputMessage.EnhanceSucceeded({ run, text }),
              }),
            ),
          );
        },
      ),
  ],
};
