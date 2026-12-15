import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as UiIxTypingIndicatorOptions from '@repo/design-system/ui/ix-typing-indicator-options';
import type {
  IxTypingIndicatorOptions,
  IxTypingPresenceOptions,
} from '@repo/design-system/ui/ix-typing-indicator-options';
import { button } from '@repo/design-system/ui/native/styles/button';
import { ixTypingIndicator as ixTypingIndicatorStyles } from '@repo/design-system/ui/native/styles/ix-typing-indicator';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxTypingPresenceControl = Native.component(
  UiIxTypingIndicatorOptions.ixTypingRosterSpec,
).make({
  init: () => ({
    ...UiIxTypingIndicatorOptions.emptyTypingRoster,
    seen: [],
    shown: [],
    typists: [],
  }),
  update: {
    Ping: ($, { name }) =>
      $.evolve(UiIxTypingIndicatorOptions.typingPing($.model, name, $.model.clockMs, $.props)),
    Send: ($, { name }) => $.evolve(UiIxTypingIndicatorOptions.typingSend($.model, name)),
    Clear: ($, { name }) =>
      $.evolve(UiIxTypingIndicatorOptions.typingClear($.model, name, $.model.clockMs, $.props)),
    Reset: ($) => $.evolve(UiIxTypingIndicatorOptions.typingReset($.model)),
    Swept: ($, { seq, elapsed }) =>
      $.model.sweepSeq === seq
        ? $.evolve(
            UiIxTypingIndicatorOptions.typingSweep($.model, $.model.clockMs + elapsed, $.props),
          )
        : $.model,
    Released: ($, { seq, elapsed }) =>
      $.model.releaseSeq === seq && $.model.releasing
        ? $.evolve(
            UiIxTypingIndicatorOptions.typingRelease($.model, $.model.clockMs + elapsed, $.props),
          )
        : $.model,
  },
  subscriptions: ({ model }) => UiIxTypingIndicatorOptions.ixTypingRosterSubscriptions(model),
  parts: (p, model) => ({
    typists: model.typists,
    beat: model.beat,
    sending: model.sending,
    ping: p.part('view', (view, name: string) =>
      Pressable(
        { view },
        { onPress: UiIxTypingIndicatorOptions.ixTypingRosterMessage.Ping({ name }) },
      ),
    ),
    send: p.part('view', (view, name: string) =>
      Pressable(
        { view },
        { onPress: UiIxTypingIndicatorOptions.ixTypingRosterMessage.Send({ name }) },
      ),
    ),
    clear: p.part('view', (view, name: string) =>
      Pressable(
        { view },
        { onPress: UiIxTypingIndicatorOptions.ixTypingRosterMessage.Clear({ name }) },
      ),
    ),
    reset: p.part('view', (view) =>
      Pressable({ view }, { onPress: UiIxTypingIndicatorOptions.ixTypingRosterMessage.Reset() }),
    ),
  }),
});

/** Manages a timed roster of active typists and exposes action buttons to its view. */
export function ixTypingPresence<M, R = never>(
  h: ThemedH<M>,
  options: IxTypingPresenceOptions<Exclude<View.Content<M, R>, View.Text>>,
) {
  const btn = button(h.reads.theme);
  const actionStyle = { ...btn.base.view, ...btn.outline.view, ...btn.sm.view };
  const labelStyle = { ...btn.base.text, ...btn.outline.text, ...btn.sm.text };
  const makeAction = (
    pressable: Native.ViewElement<M, never, Native.ViewEvents, 'view'>,
    label: string,
  ) =>
    pressable
      .key(label)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', label)
      .style(actionStyle)
      .children(h.text.style(labelStyle).children(label));

  return IxTypingPresenceControl(h, {
    key: options.key,
    props: {
      timeout: options.timeout ?? 3000,
      minVisible: options.minVisible ?? 900,
    },
    view: (parts) =>
      options.view({
        typists: parts.typists,
        beat: parts.beat,
        sending: parts.sending,
        pingButton: (label, name) => makeAction(parts.ping(h.view, name), label),
        sendButton: (label, name) => makeAction(parts.send(h.view, name), label),
        clearButton: (label, name) => makeAction(parts.clear(h.view, name), label),
        resetButton: (label) => makeAction(parts.reset(h.view), label),
      }),
  });
}

const IxTypingIndicatorControl = Native.component({
  ...UiIxTypingIndicatorOptions.ixTypingIndicatorSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    announced: UiIxTypingIndicatorOptions.describeTyping($.props.typists, $.props.max),
    wave: 0,
  }),
  update: {
    Announced: ($, { text }) =>
      $.model.announced === text ? $.model : $.evolve({ announced: text }),
    Pulsed: ($, { step }) => $.evolve({ wave: step }),
  },
  subscriptions: ({ model, props }) =>
    UiIxTypingIndicatorOptions.ixTypingIndicatorSubscriptions(model, props, true),
  view: (h, model) => {
    const { props } = h;
    const s = ixTypingIndicatorStyles(h.reads.theme);
    const label = UiIxTypingIndicatorOptions.describeTyping(props.typists, props.max);
    const active = props.typists.length > 0;
    const width = Math.round(props.size * 2);
    const dot = Math.round(props.size * 0.23);
    const gap = Math.round(props.size * 0.15);
    const visibleLabel = label && !props.sending ? label : '';

    return h.view
      .prop('accessible', true)
      .prop('role', 'status')
      .prop('accessibilityLiveRegion', 'polite')
      .prop('accessibilityLabel', model.announced || visibleLabel)
      .style(s.root.view)
      .children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({
            ...s.bubble.view,
            width,
            height: props.size,
            gap,
            ...(!active && s.bubbleIdle.view),
            ...(active && props.sending && s.bubbleSending.view),
          })
          .children(
            [0, 1, 2].map((i) => {
              const lifted = active && !props.reducedMotion && model.wave === i;
              let dotTone: { readonly opacity: number } = s.dotDim.view;
              if (props.reducedMotion) {
                dotTone = { opacity: 0.8 };
              } else if (lifted) {
                dotTone = s.dotPeak.view;
              }
              return h.view.key(`dot-${i}`).style({
                ...s.dot.view,
                width: dot,
                height: dot,
                ...dotTone,
              });
            }),
          ),
        props.showLabel && visibleLabel !== '' && h.text.style(s.label.text).children(visibleLabel),
      );
  },
});

/** A chat typing bubble with three animated dots and an accessible status announcement. */
export function ixTypingIndicator<M>(h: ThemedH<M>, options: IxTypingIndicatorOptions) {
  return IxTypingIndicatorControl(h, {
    key: options.key,
    props: {
      typists: [...options.typists],
      sending: options.sending ?? false,
      max: options.max ?? 2,
      size: options.size ?? 34,
      showLabel: options.showLabel ?? true,
      announceAfter: options.announceAfter ?? 700,
      reducedMotion: options.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
