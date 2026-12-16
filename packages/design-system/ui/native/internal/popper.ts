import { Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hoverCard } from '@repo/design-system/ui/native/styles/hover-card';
import { popover } from '@repo/design-system/ui/native/styles/popover';
import { tooltip } from '@repo/design-system/ui/native/styles/tooltip';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type {
  PopoverOpenOptions,
  PopupContentOptions,
  PopoverTriggerOptions,
  TooltipContentOptions,
  TooltipOpenState,
} from '@repo/design-system/ui/popover-options';
import * as PopoverState from '@repo/design-system/ui/popover-state';
import type { PopperKind } from '@repo/design-system/ui/popover-state';
import type { View } from 'effect/ui';

const Control = Native.component({
  ...PopoverState.popperSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...PopoverState.popperState,
  parts: (p, model) => ({
    open: p.props.open ?? model.open,
    /** The trigger opens on a press, or on a long press where a pointer would only hover. */
    press: p.part('view', (view, long: boolean) =>
      Pressable(
        { view },
        long
          ? { onLongPress: PopoverState.popperMessage.SetOpen({ open: true }) }
          : { onPress: PopoverState.popperMessage.SetOpen({ open: true }) },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    backdrop: p.part('view', (view) =>
      Pressable({ view }, { onPress: PopoverState.popperMessage.SetOpen({ open: false }) }).prop(
        'accessible',
        false,
      ),
    ),
    portal: p.part((builder) =>
      builder.on('requestClose', PopoverState.popperMessage.SetOpen({ open: false })),
    ),
  }),
});

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
/** The parts of all three popups. A tooltip on native opens only by a long press, so its state is `delayed-open`. */
export type Parts<M> = {
  readonly open: boolean;
  readonly state: TooltipOpenState;
  readonly trigger: (element?: Box<M>, options?: PopoverTriggerOptions) => Box<M>;
  readonly content: (options?: PopupContentOptions & TooltipContentOptions) => Box<M> | undefined;
};

const styleOf = (kind: PopperKind, theme: ThemedH<never>['reads']['theme']) => {
  if (kind === 'hover-card') {
    return hoverCard(theme);
  }
  return kind === 'tooltip' ? tooltip(theme) : popover(theme);
};

/**
 * The popup of a popover, a hover card or a tooltip on a touch screen: a modal
 * with the popup in the middle and a backdrop that a tap dismisses, as does
 * the hardware back request. A popover opens on a press; a hover card and a
 * tooltip, which a pointer opens by resting on the trigger, open on a long press.
 */
export function renderPopper<M, R>(
  h: ThemedH<M>,
  kind: PopperKind,
  options: PopoverOpenOptions<M> & { readonly modal?: boolean | 'trap-focus' | undefined },
  view: (parts: Parts<M>) => View.Content<M, R>,
) {
  const styles = styleOf(kind, h.reads.theme);
  return Control(h, {
    key: options.key,
    props: {
      kind,
      open: options.open,
      defaultOpen: options.defaultOpen,
      modal: options.modal,
    },
    onEmit: { Changed: ({ open }) => options.onOpenChange?.(open) },
    view: (p) =>
      view({
        open: p.open,
        state: p.open ? 'delayed-open' : 'closed',
        trigger: (element = h.view, triggerOptions = {}) =>
          (triggerOptions.disabled ? element : p.press(element, kind !== 'popover')).prop(
            'accessibilityState',
            { expanded: p.open, disabled: triggerOptions.disabled === true },
          ),
        content: (contentOptions = {}) => {
          if (!p.open) {
            return;
          }
          return h.view
            .prop('accessibilityViewIsModal', true)
            .prop('role', kind === 'tooltip' ? 'tooltip' : undefined)
            .style(
              contentOptions.width === undefined
                ? styles.popup.view
                : { ...styles.popup.view, maxWidth: contentOptions.width },
            )
            .forward((node) =>
              p
                .portal(
                  Modal(h, {
                    onRequestClose: () => {
                      /* The owned portal part binds the Back handler. */
                    },
                    transparent: true,
                    animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                  }),
                )
                .children(
                  h.view
                    .style({ flex: 1 })
                    .children(
                      p.backdrop(h.view.style(styles.backdrop.view)),
                      SafeArea(h)
                        .prop('pointerEvents', 'box-none')
                        .style(styles.modal.view)
                        .children(node),
                    ),
                ),
            );
        },
      }),
  });
}
