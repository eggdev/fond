import * as Native from '@effect/ui-native/Native';
import type { IxStreamingTextOptions } from '@repo/design-system/ui/ix-streaming-text-options';
import * as IxStreamingTextState from '@repo/design-system/ui/ix-streaming-text-state';
import { button } from '@repo/design-system/ui/native/button';
import { ixStreamingText as ixStreamingTextStyles } from '@repo/design-system/ui/native/styles/ix-streaming-text';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxStreamingTextControl = Native.component({
  ...IxStreamingTextState.ixStreamingSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => IxStreamingTextState.ixStreamingInitial($.props),
  update: {
    Advance: ($, { by }) => {
      if ($.model.status !== 'streaming') {
        return $.model;
      }
      const total = $.props.text.length;
      const next = Math.min(total, $.model.index + by);
      if (next < total) {
        return next === $.model.index ? $.model : $.evolve({ index: next });
      }
      return $.evolve({ index: total, status: 'done' }).emit(
        IxStreamingTextState.ixStreamingEvents.Done(),
      );
    },
    Start: ($) =>
      $.model.status === 'idle' || $.model.status === 'paused'
        ? $.evolve({ status: 'streaming' })
        : $.model,
    Pause: ($) => ($.model.status === 'streaming' ? $.evolve({ status: 'paused' }) : $.model),
    Skip: ($) => {
      const total = $.props.text.length;
      const done = $.evolve({ index: total, status: 'done' });
      return $.model.status === 'done'
        ? done
        : done.emit(IxStreamingTextState.ixStreamingEvents.Done());
    },
    Reset: ($) => $.evolve(IxStreamingTextState.ixStreamingInitial($.props)),
    Replay: ($) =>
      $.props.reducedMotion
        ? $.evolve({ index: $.props.text.length, status: 'done' }).emit(
            IxStreamingTextState.ixStreamingEvents.Done(),
          )
        : $.evolve({ index: 0, status: 'streaming' }),
  },
  subscriptions: ({ model, props }) => IxStreamingTextState.ixStreamingSubscriptions(model, props),
  view: (h, model) => {
    const { props } = h;
    const s = ixStreamingTextStyles(h.reads.theme);
    const { visible, status, done } = IxStreamingTextState.ixStreamingDerived(model, props);

    return h.view
      .prop('accessibilityLabel', props.label)
      .prop('accessibilityState', { busy: status === 'streaming' })
      .style(s.root.view)
      .children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' })
          .children(
            h.text.prop('accessibilityLiveRegion', 'polite').style(s.body.text).children(visible),
            !done &&
              h.view
                .prop('accessibilityElementsHidden', true)
                .prop('testID', 'ix-streaming-caret')
                .style(s.caret.view),
          ),
        props.showSkip &&
          h.view.style(s.footer.view).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: done ? 'Replay' : 'Skip',
              onPress: done
                ? IxStreamingTextState.ixStreamingMessage.Replay()
                : IxStreamingTextState.ixStreamingMessage.Skip(),
            }).prop('accessibilityLabel', done ? `Replay ${props.label}` : 'Skip to the end'),
          ),
      );
  },
});

/** Incrementally streams text with a caret and a Skip/Replay control. */
export function ixStreamingText<M>(h: ThemedH<M>, options: IxStreamingTextOptions<M>) {
  return IxStreamingTextControl(h, {
    key: options.key,
    props: {
      text: options.text,
      tokensPerSecond: options.tokensPerSecond ?? 18,
      autoStart: options.autoStart ?? true,
      showSkip: options.showSkip ?? true,
      label: options.label ?? 'Streamed response',
      reducedMotion: options.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Done: () => options.onDone?.(),
    },
  });
}
