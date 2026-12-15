import { AccessibilityInfo, Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxModalOptions } from '@repo/design-system/ui/ix-modal-options';
import * as IxModalState from '@repo/design-system/ui/ix-modal-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixModal as ixModalStyles } from '@repo/design-system/ui/native/styles/ix-modal';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect } from 'effect';
import { constUndefined } from 'effect/Function';
import { Command, Component } from 'effect/ui';
import type { View } from 'effect/ui';
import { X } from 'lucide';

const titleRef = Native.ref('IxModalTitle');
const focusTitle = Command.make('IxModalFocusTitle', {}, () =>
  AccessibilityInfo.focus(titleRef).pipe(Effect.as(Component.noop)),
);

const Control = Native.component(IxModalState.ixModalSpec).make({
  init: () => null,
  update: {
    Shown: ($) => $.run(focusTitle.make()),
    DismissRequested: ($, { reason }) =>
      IxModalState.shouldDismissIxModal(reason, $.props)
        ? $.emit(IxModalState.ixModalEvent.CloseRequested())
        : $.model,
  },
  parts: (p) => ({
    open: p.props.open,
    close: p.part('view', (b) =>
      Pressable(
        { view: b },
        { onPress: IxModalState.ixModalMessage.DismissRequested({ reason: 'close-press' }) },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    backdrop: p.part('view', (b) =>
      Pressable(
        { view: b },
        { onPress: IxModalState.ixModalMessage.DismissRequested({ reason: 'outside-press' }) },
      ).prop('accessible', false),
    ),
    portal: p.part((b) =>
      b
        .on(
          'requestClose',
          IxModalState.ixModalMessage.DismissRequested({ reason: 'close-watcher' }),
        )
        .on('show', IxModalState.ixModalMessage.Shown()),
    ),
    title: p.part('text', (b) => b.ref(titleRef)),
    id: p.id('ix-modal'),
  }),
});

export function ixModal<M, R = never>(
  h: ThemedH<M>,
  options: IxModalOptions<M, Exclude<View.Content<M, R>, View.Text>>,
): View.Child<M, R> {
  const defaults = IxModalState.ixModalDefaults(options);
  const styles = ixModalStyles(h.reads.theme);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      closeOnEscape: defaults.closeOnEscape,
      closeOnBackdrop: defaults.closeOnBackdrop,
      lockScroll: defaults.lockScroll,
      initialFocus: defaults.initialFocus,
    },
    onEmit: {
      CloseRequested: () => options.onClose(),
    },
    view: (p) => {
      if (!p.open) {
        return h.view;
      }
      const backdrop = h.view.style(styles.backdrop.view);
      const panelStyle = {
        ...styles.panel.view,
        maxWidth: defaults.maxWidth,
        ...(typeof defaults.maxHeight === 'number' ? { maxHeight: defaults.maxHeight } : {}),
      };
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
            h.view.style({ flex: 1 }).children(
              defaults.closeOnBackdrop ? p.backdrop(backdrop) : backdrop,
              SafeArea(h)
                .prop('pointerEvents', 'box-none')
                .style(styles.viewport.view)
                .children(
                  h.view
                    .prop('accessibilityViewIsModal', true)
                    .prop('accessibilityLabelledBy', p.id)
                    .prop('data-slot', 'ix-modal')
                    .style(panelStyle)
                    .children(
                      h.view.style(styles.header.view).children(
                        h.view
                          .style(styles.headerText.view)
                          .children(
                            p
                              .title(h.text)
                              .prop('nativeID', p.id)
                              .prop('accessibilityRole', 'header')
                              .style(styles.title.text)
                              .children(options.title),
                            options.description !== undefined &&
                              h.text.style(styles.description.text).children(options.description),
                          ),
                        defaults.showClose &&
                          p
                            .close(h.view)
                            .prop('accessibilityLabel', defaults.closeLabel)
                            .style(styles.closeButton.view)
                            .children(icon(h, { icon: X, size: 14, color: h.reads.theme.fgMuted })),
                      ),
                      options.children !== undefined &&
                        h.view
                          .style({ ...styles.body.view, flex: undefined, flexShrink: 1 })
                          .children(options.children),
                      options.footer !== undefined &&
                        h.view.style(styles.footer.view).children(options.footer),
                    ),
                ),
            ),
          ),
      );
    },
  });
}
