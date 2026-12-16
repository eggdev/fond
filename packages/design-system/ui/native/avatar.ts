import { Image } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { AvatarOptions } from '@repo/design-system/ui/avatar-options';
import { avatar as avatarStyles } from '@repo/design-system/ui/native/styles/avatar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ Loaded: {}, Failed: {}, DelayElapsed: {} });
const Control = Native.component({
  name: 'DesignSystemAvatar',
  props: Schema.Struct({ src: Schema.optional(Schema.String), delay: Schema.Number }),
  model: Schema.Struct({
    status: Schema.Literals(['loading', 'loaded', 'error']),
    delayElapsed: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    status: props.src ? ('loading' as const) : ('error' as const),
    delayElapsed: props.delay <= 0,
  }),
  update: {
    Loaded: ($) => $.evolve({ status: 'loaded' }),
    Failed: ($) => $.evolve({ status: 'error' }),
    DelayElapsed: ($) => $.evolve({ delayElapsed: true }),
  },
  subscriptions: ({ model, props }) => [
    !model.delayElapsed &&
      Subscription.make('fallback-delay', props.delay, (ms) =>
        Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(Message.DelayElapsed())),
      ),
  ],
  parts: (p, model) => ({
    status: model.status,
    showFallback: model.status !== 'loaded' && model.delayElapsed,
    image: p.part((image) => image.on('load', Message.Loaded()).on('error', Message.Failed())),
  }),
});

type Root<M> = ReturnType<Native.H<M>['view']['attr']>;
type Text<M> = ReturnType<Native.H<M>['text']['attr']>;
type Picture<M> = ReturnType<typeof Image<M>>;

export function avatar<M, R = never>(
  h: ThemedH<M>,
  options: AvatarOptions<Root<M>, Picture<M>, Text<M>, View.Content<M, R>>,
) {
  const { key, src, fallbackDelay = 0 } = options;
  const styles = avatarStyles(h.reads.theme);
  return Control(h, {
    key: JSON.stringify([key, src]),
    props: { src, delay: fallbackDelay },
    view: (parts) =>
      options.view({
        status: parts.status,
        root: () => h.view.style(styles.root.view),
        image: (o = {}) =>
          src
            ? parts
                .image(Image(h, { source: src, resizeMode: 'cover' }))
                .style({
                  ...styles.image.view,
                  position: 'absolute',
                  opacity: parts.status === 'loaded' ? 1 : 0,
                })
                .prop('accessible', parts.status === 'loaded')
                .prop('accessibilityRole', 'image')
                .prop('accessibilityLabel', o.alt)
            : undefined,
        fallback: () =>
          parts.showFallback
            ? h.text
                .style(styles.fallback.text)
                .forward((text) => h.view.style(styles.fallback.view).children(text))
            : undefined,
      }),
  });
}
