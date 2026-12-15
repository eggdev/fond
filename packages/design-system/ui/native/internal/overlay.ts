import { AccessibilityInfo, Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { OverlayOptions, OverlayParts } from '@repo/design-system/ui/disclosure-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { button } from '@repo/design-system/ui/native/styles/button';
import { overlay } from '@repo/design-system/ui/native/styles/overlay';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as OverlayState from '@repo/design-system/ui/overlay-state';
import type { OverlayKind } from '@repo/design-system/ui/overlay-state';
import { Effect } from 'effect';
import { Command, Component } from 'effect/ui';
import type { View } from 'effect/ui';
import { X } from 'lucide';

const trigger = Native.ref('OverlayTrigger');
const cancel = Native.ref('OverlayCancel');
const title = Native.ref('OverlayTitle');
const focusTitle = Command.make('OverlayFocusTitle', {}, () =>
  AccessibilityInfo.focus(title).pipe(Effect.as(Component.noop)),
);
const focusCancel = Command.make('OverlayFocusCancel', {}, () =>
  AccessibilityInfo.focus(cancel).pipe(Effect.as(Component.noop)),
);
const restore = Command.make('OverlayRestoreFocus', {}, () =>
  Effect.yieldNow.pipe(Effect.andThen(AccessibilityInfo.focus(trigger)), Effect.as(Component.noop)),
);
const Control = Native.component(OverlayState.overlaySpec).make({
  init: ($) => ({ open: $.props.defaultOpen ?? false }),
  update: {
    Shown: ($) => $.run($.props.kind === 'alert' ? focusCancel.make() : focusTitle.make()),
    SetOpen: ($, { open }) => {
      const step = ($.props.open === undefined ? $.evolve({ open }) : $).emit(
        OverlayState.overlayEvent.Changed({ open }),
      );
      return open || $.props.open !== undefined ? step : step.run(restore.make());
    },
  },
  parts: (p, model) => ({
    open: p.props.open ?? model.open,
    press: p.part('view', (b, open: boolean, initial = false) => {
      const control = Pressable(
        { view: b },
        { onPress: OverlayState.overlayMessage.SetOpen({ open }) },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button');
      if (open) {
        return control.ref(trigger);
      }
      return initial ? control.ref(cancel) : control;
    }),
    backdrop: p.part('view', (b) =>
      Pressable(
        { view: b },
        { onPress: OverlayState.overlayMessage.SetOpen({ open: false }) },
      ).prop('accessible', false),
    ),
    portal: p.part((b) =>
      b
        // Android's back request follows `dismissible`, as Escape does on web.
        .on('requestClose', () =>
          p.props.dismissible === false
            ? undefined
            : OverlayState.overlayMessage.SetOpen({ open: false }),
        )
        .on('show', OverlayState.overlayMessage.Shown()),
    ),
    title: p.part('text', (b) => b.ref(title)),
    id: p.id('modal'),
  }),
});
type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Text<M> = ReturnType<ThemedH<M>['text']['attr']>;
export type Parts<M> = OverlayParts<Box<M>, Box<M>, Text<M>, Text<M>>;
export function renderOverlay<M, R>(
  h: ThemedH<M>,
  kind: OverlayKind,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  const styles = overlay(h.reads.theme);
  const buttons = button(h.reads.theme);
  const loose = kind === 'alert' || kind === 'sheet';
  return Control(h, {
    key: options.key,
    props: {
      kind,
      open: options.open,
      defaultOpen: options.defaultOpen,
      modal: options.modal,
      container: options.container,
      dismissible: options.dismissible,
    },
    onEmit: { Changed: ({ open }) => options.onOpenChange?.(open) },
    view: (p) =>
      options.view({
        open: p.open,
        trigger: (el = h.view) =>
          p.press(el, true).prop('accessibilityState', { expanded: p.open }),
        close: (el = h.view) => p.press(el, false),
        title: () =>
          p
            .title(h.text)
            .prop('nativeID', p.id)
            .prop('accessibilityRole', 'header')
            .style({
              ...styles.header.text,
              ...styles.title.text,
              ...(loose && styles.titleLoose.text),
            }),
        description: () => h.text.style(styles.description.text),
        cancel: () =>
          p
            .press(h.view, false, true)
            .style({ ...buttons.base.view, ...buttons.outline.view, ...buttons.regular.view }),
        action: () =>
          p
            .press(h.view, false)
            .style({ ...buttons.base.view, ...buttons.primary.view, ...buttons.regular.view }),
        content: (o = {}) => {
          if (!p.open) {
            return;
          }
          const sheet = kind === 'sheet' || kind === 'drawer';
          const side = o.side ?? 'right';
          const close = kind !== 'alert' && kind !== 'drawer' && o.showCloseButton !== false;
          const backdrop = h.view.style(styles.backdrop.view);
          const inParent = options.container === 'parent';
          const host = inParent
            ? h.view.style(styles.inParent.view)
            : p.portal(
                Modal(h, {
                  onRequestClose: () => {
                    /* The owned portal part binds the Back handler. */
                  },
                  transparent: true,
                  animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                }),
              );
          return h.view
            .prop('accessibilityViewIsModal', !inParent)
            .prop('accessibilityLabelledBy', p.id)
            .style({
              ...styles.panel.view,
              ...(sheet && styles.side.view),
              ...(sheet && styles[side].view),
              ...(sheet && o.size === 'sm' && styles.sideSm.view),
              ...(sheet && o.size === 'lg' && styles.sideLg.view),
            })
            .forward((node) =>
              host.children(
                h.view.style({ flex: 1 }).children(
                  kind === 'alert' || options.dismissible === false
                    ? backdrop
                    : p.backdrop(backdrop),
                  SafeArea(h)
                    .prop('pointerEvents', 'box-none')
                    .style(styles.viewport.view)
                    .children(
                      node.children(
                        close &&
                          p
                            .press(h.view, false)
                            .prop('accessibilityLabel', 'Close')
                            .style(styles.close.view)
                            .children(icon(h, { icon: X, size: 16 })),
                      ),
                    ),
                ),
              ),
            );
        },
      }),
  });
}
export function header<M>(h: ThemedH<M>, loose = false) {
  const styles = overlay(h.reads.theme);
  return h.view.style({ ...styles.header.view, ...(loose && styles.headerLoose.view) });
}
export function footer<M>(h: ThemedH<M>) {
  return h.view.style(overlay(h.reads.theme).footer.view);
}
