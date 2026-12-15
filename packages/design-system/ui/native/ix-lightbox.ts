import { AccessibilityInfo, Image, Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxLightboxOptions } from '@repo/design-system/ui/ix-lightbox-options';
import * as IxLightboxState from '@repo/design-system/ui/ix-lightbox-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixLightbox as ixLightboxStyles } from '@repo/design-system/ui/native/styles/ix-lightbox';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect } from 'effect';
import { constUndefined } from 'effect/Function';
import { Command, Component } from 'effect/ui';
import type { View } from 'effect/ui';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide';

const titleRef = Native.ref('IxLightboxTitle');
const focusTitle = Command.make('IxLightboxFocusTitle', {}, () =>
  AccessibilityInfo.focus(titleRef).pipe(Effect.as(Component.noop)),
);

const Control = Native.component(IxLightboxState.ixLightboxSpec).make({
  init: ($) => ({
    index: IxLightboxState.clampLightboxIndex($.props.index ?? $.props.defaultIndex, $.props.count),
    scale: 1,
  }),
  update: {
    Shown: ($) => $.run(focusTitle.make()),
    DismissRequested: ($) => $.evolve({ scale: 1 }).emit(IxLightboxState.ixLightboxEvent.Closed()),
    Close: ($) => $.evolve({ scale: 1 }).emit(IxLightboxState.ixLightboxEvent.Closed()),
    Prev: ($) => {
      const current = IxLightboxState.clampLightboxIndex(
        $.props.index ?? $.model.index,
        $.props.count,
      );
      const next = IxLightboxState.stepLightboxIndex(current, -1, $.props.count, $.props.loop);
      if (next === current) {
        return $.model;
      }
      return (
        $.props.index === undefined ? $.evolve({ index: next, scale: 1 }) : $.evolve({ scale: 1 })
      ).emit(IxLightboxState.ixLightboxEvent.IndexChanged({ index: next }));
    },
    Next: ($) => {
      const current = IxLightboxState.clampLightboxIndex(
        $.props.index ?? $.model.index,
        $.props.count,
      );
      const next = IxLightboxState.stepLightboxIndex(current, 1, $.props.count, $.props.loop);
      if (next === current) {
        return $.model;
      }
      return (
        $.props.index === undefined ? $.evolve({ index: next, scale: 1 }) : $.evolve({ scale: 1 })
      ).emit(IxLightboxState.ixLightboxEvent.IndexChanged({ index: next }));
    },
    ToggleZoom: ($) =>
      $.evolve({ scale: IxLightboxState.toggleLightboxScale($.model.scale, $.props.maxScale) }),
    ZoomIn: ($) =>
      $.evolve({
        scale: IxLightboxState.clampLightboxScale(
          $.model.scale * IxLightboxState.IX_LIGHTBOX_ZOOM_STEP,
          $.props.maxScale,
        ),
      }),
    ZoomOut: ($) =>
      $.evolve({
        scale: IxLightboxState.clampLightboxScale(
          $.model.scale / IxLightboxState.IX_LIGHTBOX_ZOOM_STEP,
          $.props.maxScale,
        ),
      }),
    ResetZoom: ($) => $.evolve({ scale: 1 }),
  },
  parts: (p, model) => ({
    open: p.props.open,
    activeIndex: IxLightboxState.clampLightboxIndex(p.props.index ?? model.index, p.props.count),
    scale: model.scale,
    id: p.id('ix-lightbox'),
    close: p.part('view', (b) =>
      Pressable({ view: b }, { onPress: IxLightboxState.ixLightboxMessage.Close() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    prev: p.part('view', (b, disabled: boolean) =>
      (disabled ? b : Pressable({ view: b }, { onPress: IxLightboxState.ixLightboxMessage.Prev() }))
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityState', { disabled }),
    ),
    next: p.part('view', (b, disabled: boolean) =>
      (disabled ? b : Pressable({ view: b }, { onPress: IxLightboxState.ixLightboxMessage.Next() }))
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityState', { disabled }),
    ),
    zoom: p.part('view', (b) =>
      Pressable({ view: b }, { onPress: IxLightboxState.ixLightboxMessage.ToggleZoom() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    backdrop: p.part('view', (b) =>
      Pressable({ view: b }, { onPress: IxLightboxState.ixLightboxMessage.Close() }).prop(
        'accessible',
        false,
      ),
    ),
    portal: p.part((b) =>
      b
        .on(
          'requestClose',
          IxLightboxState.ixLightboxMessage.DismissRequested({ reason: 'close-watcher' }),
        )
        .on('show', IxLightboxState.ixLightboxMessage.Shown()),
    ),
    title: p.part('text', (b) => b.ref(titleRef)),
  }),
});

export function ixLightbox<M>(h: ThemedH<M>, options: IxLightboxOptions<M>): View.Child<M> {
  const items = IxLightboxState.ixLightboxItems(options);
  const defaults = IxLightboxState.ixLightboxDefaults(options);
  const styles = ixLightboxStyles(h.reads.theme);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      count: items.length,
      index: options.index,
      defaultIndex: defaults.defaultIndex,
      loop: defaults.loop,
      maxScale: defaults.maxScale,
    },
    onEmit: {
      Closed: () => options.onClose(),
      IndexChanged: ({ index }) => options.onIndexChange?.(index),
    },
    view: (p) => {
      const item = items[p.activeIndex];
      if (!p.open || !item) {
        return h.view;
      }
      const zoomed = p.scale > 1.05;
      const multiple = items.length > 1;
      const canPrev = IxLightboxState.canStepLightbox(
        p.activeIndex,
        -1,
        items.length,
        defaults.loop,
      );
      const canNext = IxLightboxState.canStepLightbox(
        p.activeIndex,
        1,
        items.length,
        defaults.loop,
      );
      return h.view.children(
        p
          .portal(
            Modal(h, {
              transparent: true,
              onRequestClose: constUndefined,
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
            }),
          )
          .children(
            SafeArea(h)
              .prop('accessibilityViewIsModal', true)
              .prop('accessibilityLabelledBy', p.id)
              .prop('data-slot', 'ix-lightbox')
              .style({ flex: 1 })
              .children(
                p.backdrop(h.view.style(styles.backdrop.view)),
                h.view.style(styles.stage.view).children(
                  h.view.style(styles.imageFrame.view).children(
                    Image(h, { source: item.src, resizeMode: 'contain' })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'image')
                      .prop('accessibilityLabel', item.alt)
                      .style({
                        width: item.width ?? 320,
                        height: item.height ?? 200,
                        transform: [{ scale: p.scale }],
                      }),
                  ),
                ),
                h.view.style(styles.chrome.view).children(
                  h.view.style(styles.caption.view).children(
                    p
                      .title(h.text)
                      .prop('nativeID', p.id)
                      .prop('accessibilityRole', 'header')
                      .style(styles.captionText.text)
                      .children(item.caption ?? item.alt),
                    multiple &&
                      h.text
                        .style(styles.counterText.text)
                        .children(`${p.activeIndex + 1} / ${items.length}`),
                  ),
                  h.view.style(styles.controls.view).children(
                    p
                      .zoom(h.view)
                      .prop('accessibilityLabel', zoomed ? 'Zoom out' : 'Zoom in')
                      .style(styles.chromeButton.view)
                      .children(
                        icon(h, {
                          icon: zoomed ? ZoomOut : ZoomIn,
                          size: 15,
                          color: h.reads.theme.fg,
                        }),
                      ),
                    p
                      .close(h.view)
                      .prop('accessibilityLabel', defaults.closeLabel)
                      .style(styles.chromeButton.view)
                      .children(icon(h, { icon: X, size: 15, color: h.reads.theme.fg })),
                  ),
                ),
                multiple &&
                  h.view.style(styles.navBar.view).children(
                    p
                      .prev(h.view, !canPrev)
                      .prop('accessibilityLabel', defaults.prevLabel)
                      .style({
                        ...styles.chromeButton.view,
                        ...(canPrev ? {} : styles.chromeButtonDisabled.view),
                      })
                      .children(icon(h, { icon: ChevronLeft, size: 15, color: h.reads.theme.fg })),
                    p
                      .next(h.view, !canNext)
                      .prop('accessibilityLabel', defaults.nextLabel)
                      .style({
                        ...styles.chromeButton.view,
                        ...(canNext ? {} : styles.chromeButtonDisabled.view),
                      })
                      .children(icon(h, { icon: ChevronRight, size: 15, color: h.reads.theme.fg })),
                  ),
              ),
          ),
      );
    },
  });
}
