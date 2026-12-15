import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import { animatedSignature } from '@repo/design-system/ui/web/animated-signature';
import { appleHello } from '@repo/design-system/ui/web/apple-hello';
import { button } from '@repo/design-system/ui/web/button';
import { logoTraceLoader } from '@repo/design-system/ui/web/logo-trace-loader';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stage: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 86)',
    maxWidth: '100%',
    minHeight: 'calc(var(--spacing) * 62)',
    paddingBlock: space[6],
    paddingInline: space[4],
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    color: color.fg,
  },
  stack: {
    display: 'grid',
    justifyItems: 'end',
    gap: space[4],
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 128)',
  },
  centered: {
    display: 'grid',
    justifyItems: 'center',
    gap: space[5],
    width: '100%',
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[2],
  },
});

const ReplayMessage = UiSchema.TaggedEnum({ Replayed: {} });

const SignatureDemo = Html.component({
  name: 'GalleryAnimatedSignatureDemo',
  model: Schema.Struct({ replay: Schema.Number }),
  message: ReplayMessage,
}).make({
  init: () => ({ replay: 0 }),
  update: { Replayed: ($) => $.evolve({ replay: $.model.replay + 1 }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stage).className).children(
      h.div.class(stylex.props(layout.stack).className).children(
        animatedSignature(h, { key: 'signature', replay: model.replay }),
        button(h, {
          label: 'Replay signature',
          variant: 'outline',
          size: 'sm',
          onPress: ReplayMessage.Replayed(),
        }),
      ),
    ),
});

const HelloDemo = Html.component({
  name: 'GalleryAppleHelloDemo',
  model: Schema.Struct({ replay: Schema.Number }),
  message: ReplayMessage,
}).make({
  init: () => ({ replay: 0 }),
  update: { Replayed: ($) => $.evolve({ replay: $.model.replay + 1 }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stage).className).children(
      h.div.class(stylex.props(layout.centered).className).children(
        appleHello(h, { key: 'hello', replay: model.replay }),
        button(h, {
          label: 'Replay hello',
          variant: 'outline',
          size: 'sm',
          onPress: ReplayMessage.Replayed(),
        }),
      ),
    ),
});

const LoaderMessage = UiSchema.TaggedEnum({ Finished: {}, Replayed: {} });

const LoaderDemo = Html.component({
  name: 'GalleryLogoTraceLoaderDemo',
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoaderMessage,
}).make({
  init: () => ({ loading: true }),
  update: {
    Finished: ($) => $.evolve({ loading: false }),
    Replayed: ($) => $.evolve({ loading: true }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stage).className).children(
      h.div.class(stylex.props(layout.centered).className).children(
        logoTraceLoader(h, { key: 'loader', loading: model.loading }),
        h.div.class(stylex.props(layout.controls).className).children(
          button(h, {
            label: 'Finish loading',
            variant: 'outline',
            size: 'sm',
            onPress: LoaderMessage.Finished(),
          }),
          button(h, {
            label: 'Replay',
            variant: 'outline',
            size: 'sm',
            onPress: LoaderMessage.Replayed(),
          }),
        ),
      ),
    ),
});

export function gallerySvgTraces<M>(h: Html.H<M>) {
  return {
    'animated-signature': () => SignatureDemo(h, { key: 'gallery-animated-signature' }),
    'apple-hello': () => HelloDemo(h, { key: 'gallery-apple-hello' }),
    'logo-trace-loader': () => LoaderDemo(h, { key: 'gallery-logo-trace-loader' }),
  };
}
