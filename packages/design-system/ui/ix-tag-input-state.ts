import type {
  IxTagInputOptions,
  IxTagRejection,
  IxTagValidator,
} from '@repo/design-system/ui/ix-tag-input-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';
import { evolve } from 'effect/ui/UiStruct';

export const IX_TAG_REJECT_MS = 2400;
export const IX_TAG_FLASH_MS = 460;

export const ixTagRejectionSchema = Schema.Literals(['duplicate', 'limit', 'invalid']);

const rejectionRecordSchema = Schema.NullOr(
  Schema.Struct({
    reason: ixTagRejectionSchema,
    tag: Schema.String,
    visible: Schema.Boolean,
  }),
);

export const ixTagMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Key: {
    key: Schema.String,
    repeat: Schema.Boolean,
    start: Schema.NullOr(Schema.Number),
    end: Schema.NullOr(Schema.Number),
  },
  Pasted: { text: Schema.String },
  Blurred: {},
  Focused: {},
  Added: { raws: Schema.Array(Schema.String) },
  Removed: { index: Schema.Number, refocus: Schema.Boolean },
  RejectExpired: { seq: Schema.Number },
  FlashExpired: { seq: Schema.Number },
});

export const ixTagEvents = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) },
});

export const ixTagSpec = {
  name: 'IxTagInput',
  props: Schema.Struct({
    uid: Schema.String,
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
    max: Schema.optional(Schema.Number),
    separators: Schema.Array(Schema.String),
    allowDuplicates: Schema.Boolean,
    label: Schema.optional(Schema.String),
    placeholder: Schema.String,
    hint: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    internal: Schema.Array(Schema.String),
    draft: Schema.String,
    armed: Schema.Number,
    focused: Schema.Boolean,
    rejection: rejectionRecordSchema,
    flashed: Schema.NullOr(Schema.String),
    announcement: Schema.String,
    rejectSeq: Schema.Number,
    flashSeq: Schema.Number,
    focusSeq: Schema.Number,
  }),
  message: ixTagMessage,
  events: ixTagEvents,
} as const;

export type IxTagProps = typeof ixTagSpec.props.Type;
export type IxTagModel = typeof ixTagSpec.model.Type;

type TagContext = {
  readonly uid: string;
  readonly tags: ReadonlyArray<string>;
  readonly controlled: boolean;
  readonly max: number | undefined;
  readonly separators: ReadonlyArray<string>;
  readonly allowDuplicates: boolean;
};

type Step = { readonly model: IxTagModel; readonly changed: ReadonlyArray<string> | null };

const validators = new Map<string, IxTagValidator>();

export function registerIxTagValidator(uid: string, validate: IxTagValidator | undefined) {
  if (validate) {
    validators.set(uid, validate);
  } else {
    validators.delete(uid);
  }
}

export function cleanIxTag(raw: string) {
  return raw.trim().replaceAll(/\s+/gu, ' ');
}

export function ixTagSplitter(separators: ReadonlyArray<string>) {
  const escaped = separators.map((s) => s.replaceAll(/[\\\]^-]/gu, '\\$&')).join('');
  return new RegExp(`[${escaped}\\n\\r\\t]+`, 'u');
}

export function currentIxTags(props: IxTagProps, model: IxTagModel): ReadonlyArray<string> {
  return props.value ?? model.internal;
}

export function armedIxTagIndex(model: IxTagModel, tags: ReadonlyArray<string>) {
  return model.armed >= tags.length ? -1 : model.armed;
}

export function ixTagRejectionMessage(rejection: IxTagModel['rejection'], max: number | undefined) {
  if (!rejection) {
    return '';
  }
  if (rejection.reason === 'duplicate') {
    return `${rejection.tag} is already in the list`;
  }
  return rejection.reason === 'limit'
    ? `That is the limit of ${max} tags`
    : `${rejection.tag} is not allowed here`;
}

function dismissRejection(model: IxTagModel): IxTagModel {
  return {
    ...model,
    rejection:
      model.rejection && model.rejection.visible
        ? { ...model.rejection, visible: false }
        : model.rejection,
    rejectSeq: model.rejectSeq + 1,
  };
}

function refuseTag(
  model: IxTagModel,
  ctx: TagContext,
  reason: IxTagRejection,
  tag: string,
): IxTagModel {
  let announcement = `${tag} is not allowed here.`;
  if (reason === 'duplicate') {
    announcement = `${tag} is already in the list.`;
  } else if (reason === 'limit') {
    announcement = `That is the limit of ${ctx.max} tags.`;
  }
  const next: IxTagModel = {
    ...model,
    rejection: { reason, tag, visible: true },
    rejectSeq: model.rejectSeq + 1,
    announcement,
  };
  return reason === 'duplicate' ? { ...next, flashed: tag, flashSeq: model.flashSeq + 1 } : next;
}

function applyTags(model: IxTagModel, ctx: TagContext, next: ReadonlyArray<string>): Step {
  return {
    model: ctx.controlled ? model : { ...model, internal: [...next] },
    changed: next,
  };
}

export function addIxTags(initial: IxTagModel, ctx: TagContext, raws: ReadonlyArray<string>): Step {
  const next = [...ctx.tags];
  let added = 0;
  let failure: { reason: IxTagRejection; tag: string } | null = null;
  const check = validators.get(ctx.uid);

  for (const raw of raws) {
    const candidate = cleanIxTag(raw);
    if (!candidate) {
      continue;
    }
    if (ctx.max !== undefined && next.length >= ctx.max) {
      failure = { reason: 'limit', tag: candidate };
      break;
    }
    if (!ctx.allowDuplicates) {
      const twin = next.find((t) => t.toLowerCase() === candidate.toLowerCase());
      if (twin) {
        failure = { reason: 'duplicate', tag: twin };
        continue;
      }
    }
    if (check && !check(candidate, next)) {
      failure = { reason: 'invalid', tag: candidate };
      continue;
    }
    next.push(candidate);
    added += 1;
  }

  let model = initial;
  let changed: ReadonlyArray<string> | null = null;
  if (added > 0) {
    const { model: nextModel, changed: nextChanged } = applyTags(model, ctx, next);
    changed = nextChanged;
    const summary = added === 1 ? next.at(-1) : `${added} tags`;
    model = dismissRejection({
      ...nextModel,
      draft: '',
      armed: -1,
      announcement: `${summary} added, ${next.length} total.`,
    });
  }
  if (failure) {
    model = refuseTag(model, ctx, failure.reason, failure.tag);
  }
  return { model, changed };
}

export function removeIxTagAt(initial: IxTagModel, ctx: TagContext, index: number): Step {
  if (index < 0 || index >= ctx.tags.length) {
    return { model: initial, changed: null };
  }
  const gone = ctx.tags[index];
  const next = ctx.tags.filter((_, i) => i !== index);
  const applied = applyTags(initial, ctx, next);
  return {
    model: dismissRejection({
      ...applied.model,
      armed: -1,
      announcement: `${gone} removed, ${next.length} left.`,
    }),
    changed: applied.changed,
  };
}

function armTag(model: IxTagModel, ctx: TagContext, index: number): IxTagModel {
  return {
    ...model,
    armed: index,
    announcement: `${ctx.tags[index]} selected, press Backspace again to remove it.`,
  };
}

export function claimsIxTagKey(
  info: { readonly key: string; readonly start: number | null; readonly end: number | null },
  draft: string,
  tags: ReadonlyArray<string>,
  armedIndex: number,
  separators: ReadonlyArray<string>,
) {
  if (info.key === 'Enter' || separators.includes(info.key)) {
    return true;
  }
  if (info.key === 'Backspace' && draft === '') {
    return true;
  }
  if (info.key === 'ArrowLeft') {
    return info.start === 0 && info.end === 0 && tags.length > 0;
  }
  return (
    armedIndex >= 0 && (info.key === 'Delete' || info.key === 'ArrowRight' || info.key === 'Escape')
  );
}

type KeyEventInfo = {
  readonly key: string;
  readonly repeat: boolean;
  readonly start: number | null;
  readonly end: number | null;
};

function pressArrowOrEscape(
  model: IxTagModel,
  ctx: TagContext,
  armedIndex: number,
  info: KeyEventInfo,
): Step {
  const none: Step = { model, changed: null };
  if (info.key === 'ArrowLeft') {
    if (info.start !== 0 || info.end !== 0 || ctx.tags.length === 0) {
      return none;
    }
    const nextIndex = armedIndex < 0 ? ctx.tags.length - 1 : Math.max(0, armedIndex - 1);
    return { model: armTag(model, ctx, nextIndex), changed: null };
  }
  if (info.key === 'ArrowRight' && armedIndex >= 0) {
    return armedIndex >= ctx.tags.length - 1
      ? { model: { ...model, armed: -1 }, changed: null }
      : { model: armTag(model, ctx, armedIndex + 1), changed: null };
  }
  return info.key === 'Escape' && armedIndex >= 0
    ? { model: { ...model, armed: -1 }, changed: null }
    : none;
}

export function pressIxTagKey(model: IxTagModel, ctx: TagContext, info: KeyEventInfo): Step {
  const armedIndex = armedIxTagIndex(model, ctx.tags);
  const none: Step = { model, changed: null };

  if (info.key === 'Enter' || ctx.separators.includes(info.key)) {
    return addIxTags(model, ctx, [model.draft]);
  }
  if (info.key === 'Backspace' && model.draft === '') {
    if (info.repeat) {
      return none;
    }
    if (armedIndex >= 0) {
      return removeIxTagAt(model, ctx, armedIndex);
    }
    return ctx.tags.length > 0
      ? { model: armTag(model, ctx, ctx.tags.length - 1), changed: null }
      : none;
  }
  if (info.key === 'Delete' && armedIndex >= 0) {
    return info.repeat ? none : removeIxTagAt(model, ctx, armedIndex);
  }
  return pressArrowOrEscape(model, ctx, armedIndex, info);
}

const contextOf = (props: IxTagProps, model: IxTagModel): TagContext => ({
  uid: props.uid,
  tags: props.value ?? model.internal,
  controlled: props.value !== undefined,
  max: props.max,
  separators: props.separators,
  allowDuplicates: props.allowDuplicates,
});

type Update = Component.Update<
  typeof ixTagSpec.model.Type,
  typeof ixTagMessage.Type,
  typeof ixTagEvents.Type,
  typeof ixTagSpec.props.Type
>;

function applyStep($: Update, step: Step) {
  const evolved = $.evolve(step.model);
  return step.changed === null
    ? evolved
    : evolved.emit(ixTagEvents.Changed({ tags: [...step.changed] }));
}

const tag = Component.define(ixTagSpec);
const reducer = tag.update({
  Typed: ($, { value }) => $.evolve(dismissRejection(evolve($.model, { draft: value, armed: -1 }))),
  Key: ($, info) => applyStep($, pressIxTagKey($.model, contextOf($.props, $.model), info)),
  Pasted: ($, { text }) => {
    const ctx = contextOf($.props, $.model);
    return applyStep($, addIxTags($.model, ctx, text.split(ixTagSplitter(ctx.separators))));
  },
  Blurred: ($) =>
    $.model.armed === -1 && !$.model.focused ? $.model : $.evolve({ armed: -1, focused: false }),
  Focused: ($) => ($.model.focused ? $.model : $.evolve({ focused: true })),
  Added: ($, { raws }) => applyStep($, addIxTags($.model, contextOf($.props, $.model), raws)),
  Removed: ($, { index, refocus }) => {
    const step = removeIxTagAt($.model, contextOf($.props, $.model), index);
    const model = refocus ? { ...step.model, focusSeq: step.model.focusSeq + 1 } : step.model;
    return applyStep($, { ...step, model });
  },
  RejectExpired: ($, { seq }) =>
    $.model.rejectSeq !== seq || $.model.rejection === null
      ? $.model
      : $.evolve({ rejection: { ...$.model.rejection, visible: false } }),
  FlashExpired: ($, { seq }) =>
    $.model.flashSeq === seq && $.model.flashed !== null ? $.evolve({ flashed: null }) : $.model,
});

export const ixTagState = {
  init: ($: { readonly props: IxTagProps }): IxTagModel => ({
    internal: [...($.props.defaultValue ?? [])],
    draft: '',
    armed: -1,
    focused: false,
    rejection: null,
    flashed: null,
    announcement: '',
    rejectSeq: 0,
    flashSeq: 0,
    focusSeq: 0,
  }),
  update: ($: Update, message: typeof ixTagMessage.Type) => reducer($, message),
};

export function ixTagBindings<M>(uid: string, options: IxTagInputOptions<M>) {
  registerIxTagValidator(uid, options.validate);
  return {
    key: options.key,
    props: {
      uid,
      ...(options.value === undefined ? {} : { value: [...options.value] }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: [...options.defaultValue] }),
      ...(options.max === undefined ? {} : { max: options.max }),
      separators: [...(options.separators ?? [','])],
      allowDuplicates: options.allowDuplicates ?? false,
      ...(options.label === undefined ? {} : { label: options.label }),
      placeholder: options.placeholder ?? 'Add a tag',
      hint: options.hint ?? 'Enter adds · Backspace removes',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Changed: ({ tags }: { tags: ReadonlyArray<string> }) => options.onChange?.([...tags]),
    },
  };
}
