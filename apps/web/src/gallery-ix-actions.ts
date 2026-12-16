import * as IxSignaturePadState from '@repo/design-system/ui/ix-signature-pad-state';
import { color, radius, space, text } from '@repo/design-system/ui/tokens.stylex';
import { ixLikeBurst } from '@repo/design-system/ui/web/ix-like-burst';
import { ixLoadingButton } from '@repo/design-system/ui/web/ix-loading-button';
import * as IxSignaturePad from '@repo/design-system/ui/web/ix-signature-pad';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  padStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    width: 'calc(var(--spacing) * 105)',
    maxWidth: '100%',
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[4],
  },
  note: {
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  previewBox: {
    display: 'flex',
    alignItems: 'center',
    minHeight: space[16],
    paddingInline: space[3],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
});

const SignatureDemoMessage = UiSchema.TaggedEnum({
  ValueChanged: { count: Schema.Number },
  Saved: { strokes: IxSignaturePadState.SignaturePadStrokesSchema },
});

const SignaturePadDemo = Html.component({
  name: 'GalleryIxSignaturePadDemo',
  model: Schema.Struct({
    count: Schema.Number,
    saved: IxSignaturePadState.SignaturePadStrokesSchema,
  }),
  message: SignatureDemoMessage,
}).make({
  init: () => ({ count: 0, saved: [] }),
  update: {
    ValueChanged: ($, { count }) => $.evolve({ count }),
    Saved: ($, { strokes }) => $.evolve({ saved: strokes }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.padStack).className).children(
      IxSignaturePad.ixSignaturePad(h, {
        key: 'main',
        onValueChange: (value) => SignatureDemoMessage.ValueChanged({ count: value.length }),
        onSave: (strokes) => SignatureDemoMessage.Saved({ strokes }),
      }),
      h.p.class(stylex.props(layout.note).className).children(`Strokes: ${model.count}`),
      h.div
        .class(stylex.props(layout.previewBox).className)
        .children(
          model.saved.length === 0
            ? h.span.class(stylex.props(layout.note).className).children('No saved signature')
            : IxSignaturePad.ixSignaturePadPreview(h, { strokes: model.saved, height: 40 }),
        ),
    ),
});

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
const saveAction = () => delay(80);
const failAction = async () => {
  await delay(80);
  throw new Error('Publish failed');
};

const LoadingDemoMessage = UiSchema.TaggedEnum({
  Succeeded: {},
  Failed: {},
});

const LoadingButtonDemo = Html.component({
  name: 'GalleryIxLoadingButtonDemo',
  model: Schema.Struct({ successes: Schema.Number, errors: Schema.Number }),
  message: LoadingDemoMessage,
}).make({
  init: () => ({ successes: 0, errors: 0 }),
  update: {
    Succeeded: ($) => $.evolve({ successes: $.model.successes + 1 }),
    Failed: ($) => $.evolve({ errors: $.model.errors + 1 }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.row).className).children(
      ixLoadingButton(h, {
        key: 'save',
        action: saveAction,
        label: 'Save changes',
        loadingLabel: 'Saving',
        successLabel: 'Saved',
        resetAfter: 180,
        onSuccess: () => LoadingDemoMessage.Succeeded(),
      }),
      ixLoadingButton(h, {
        key: 'publish',
        action: failAction,
        label: 'Publish',
        loadingLabel: 'Publishing',
        errorLabel: 'Try again',
        resetAfter: 180,
        onError: () => LoadingDemoMessage.Failed(),
      }),
      ixLoadingButton(h, {
        key: 'disabled',
        action: saveAction,
        label: 'Disabled',
        disabled: true,
      }),
      h.span
        .class(stylex.props(layout.note).className)
        .children(`Saved ${model.successes} · Errors ${model.errors}`),
    ),
});

const LikeDemoMessage = UiSchema.TaggedEnum({
  Toggled: { liked: Schema.Boolean },
});

const LikeBurstDemo = Html.component({
  name: 'GalleryIxLikeBurstDemo',
  model: Schema.Struct({ toggles: Schema.Number }),
  message: LikeDemoMessage,
}).make({
  init: () => ({ toggles: 0 }),
  update: {
    Toggled: ($) => $.evolve({ toggles: $.model.toggles + 1 }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.row).className).children(
      ixLikeBurst(h, {
        key: 'plain',
        initialCount: 128,
        settle: 60,
        label: 'Like',
        activeLabel: 'Liked',
      }),
      ixLikeBurst(h, {
        key: 'saved',
        initialLiked: true,
        initialCount: 1204,
        settle: 60,
        onCommit: () => delay(40),
        onToggle: (liked) => LikeDemoMessage.Toggled({ liked }),
        label: 'Like post',
        activeLabel: 'Liked',
      }),
      ixLikeBurst(h, {
        key: 'off',
        initialCount: 9,
        label: 'Disabled like',
        disabled: true,
      }),
      h.span.class(stylex.props(layout.note).className).children(`Toggles: ${model.toggles}`),
    ),
});

export function galleryIxActions<M>(h: Html.H<M>) {
  return {
    'ix-signature-pad': () => SignaturePadDemo(h, { key: 'gallery-ix-signature-pad' }),
    'ix-loading-button': () => LoadingButtonDemo(h, { key: 'gallery-ix-loading-button' }),
    'ix-like-burst': () => LikeBurstDemo(h, { key: 'gallery-ix-like-burst' }),
  };
}
