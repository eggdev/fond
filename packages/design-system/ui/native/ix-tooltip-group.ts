import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxTooltipGroupOptions,
  IxTooltipOptions,
} from '@repo/design-system/ui/ix-tooltip-group-options';
import * as IxTooltipGroupState from '@repo/design-system/ui/ix-tooltip-group-state';
import { ixTooltipGroup as ixTooltipGroupStyles } from '@repo/design-system/ui/native/styles/ix-tooltip-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const GroupControl = Native.component({
  ...IxTooltipGroupState.ixTooltipGroupSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxTooltipGroupState.ixTooltipGroupState,
  parts: (p, model) => ({
    activeId: model.activeId,
    warm: model.warm,
    anchor: p.part('view', (view, id: string, order: number, disabled: boolean) => {
      if (disabled) {
        return view;
      }
      const openMessage = IxTooltipGroupState.ixTooltipGroupMessage.OpenRequested({
        id,
        immediate: true,
        order,
      });
      return Pressable({ view }, { onPress: openMessage, onLongPress: openMessage })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button');
    }),
    backdrop: p.part('view', (view, id: string) =>
      Pressable(
        { view },
        {
          onPress: IxTooltipGroupState.ixTooltipGroupMessage.CloseRequested({
            id,
            immediate: true,
          }),
        },
      ).prop('accessible', false),
    ),
    portal: p.part((builder, id: string) =>
      builder.on(
        'requestClose',
        IxTooltipGroupState.ixTooltipGroupMessage.CloseRequested({ id, immediate: true }),
      ),
    ),
  }),
});

type NativeContent<M, R> = Exclude<View.Content<M, R>, View.Text>;

/**
 * Tooltips that share group state on native: pressing or long-pressing a
 * trigger displays its tooltip in a modal; tapping outside or pressing back
 * dismisses it.
 */
export function ixTooltipGroup<M, R = never>(
  h: ThemedH<M>,
  options: IxTooltipGroupOptions<M, NativeContent<M, R>>,
) {
  const styles = ixTooltipGroupStyles(h.reads.theme);
  const groupUid = h.id('ix-tooltip-group', options.key);
  return GroupControl(h, {
    key: options.key,
    props: {
      openDelay: options.openDelay ?? 200,
      closeDelay: options.closeDelay ?? 120,
      skipDelay: options.skipDelay ?? 400,
    },
    onEmit: { WarmChanged: ({ warm }) => options.onWarmChange?.(warm) },
    view: (parts) => {
      let index = 0;
      const tip = (tipOptions: IxTooltipOptions<M, NativeContent<M, R>>): NativeContent<M, R> => {
        const order = index;
        index += 1;
        const tipId = `${groupUid}-${tipOptions.key ?? order}`;
        const open = parts.activeId === tipId && tipOptions.disabled !== true;
        return h.view
          .key(tipOptions.key ?? String(order))
          .style(styles.anchor.view)
          .children(
            parts
              .anchor(
                h.view.prop('accessibilityLabel', tipOptions.label).prop('accessibilityState', {
                  expanded: open,
                  disabled: tipOptions.disabled === true,
                }),
                tipId,
                order,
                tipOptions.disabled === true,
              )
              .children(tipOptions.children),
            open &&
              parts
                .portal(
                  Modal(h, {
                    onRequestClose: () => {
                      /* The owned portal part binds the hardware back handler. */
                    },
                    transparent: true,
                    animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                    statusBarTranslucent: true,
                  }),
                  tipId,
                )
                .children(
                  h.view.style({ flex: 1 }).children(
                    parts.backdrop(h.view.style(styles.backdrop.view), tipId),
                    h.view
                      .prop('pointerEvents', 'box-none')
                      .style(styles.modal.view)
                      .children(
                        h.view
                          .prop('accessibilityViewIsModal', true)
                          .prop('role', 'tooltip')
                          .style(styles.bubble.view)
                          .children(h.text.style(styles.label.text).children(tipOptions.label)),
                      ),
                  ),
                ),
          );
      };
      return h.view.style(styles.group.view).children(options.children(tip));
    },
  });
}

/**
 * A standalone tooltip on native opened by press or long-press and dismissed
 * by tapping outside or pressing back.
 */
export function ixTooltip<M, R = never>(
  h: ThemedH<M>,
  options: IxTooltipOptions<M, NativeContent<M, R>>,
) {
  return ixTooltipGroup<M, R>(h, {
    key: options.key ? `solo-${options.key}` : undefined,
    openDelay: options.openDelay,
    closeDelay: options.closeDelay,
    skipDelay: options.skipDelay,
    onWarmChange: options.onOpenChange,
    children: (tip) => tip(options),
  });
}
