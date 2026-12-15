import { Animation, Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { toast as toastStyles } from '@repo/design-system/ui/native/styles/toast';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  ToastOptions,
  ToastParts,
  ToastProviderConfig,
  ToastProviderOptions,
  ToastViewportOptions,
} from '@repo/design-system/ui/toast-options';
import * as ToastState from '@repo/design-system/ui/toast-state';
import * as ToastSwipe from '@repo/design-system/ui/toast-swipe';
import { X } from 'lucide';

/** Radix's `ToastProvider`: the options the viewport and the toasts share. */
export function toastProvider(options: ToastProviderOptions = {}) {
  return ToastState.toastProvider(options);
}

type Box<M> = Native.ViewElement<M, never, Native.ViewEvents, 'view'>;
type Text<M> = Native.TextElement<M, never, Native.TextEvents, 'text'>;
type Parts<M> = ToastParts<Text<M>, Box<M>>;
type Content<M> = ReadonlyArray<Native.NoTextInput<M>>;

/** How far a toast travels as it leaves, in points: past the widest toast. */
const EXIT = 420;
/** How far above its place a toast starts as it enters. */
const ENTER = 96;
const MOTION = 150;

/**
 * Radix's `ToastViewport` for native: the region at the top of the screen
 * that holds the toasts, newest nearest the edge. It lets touches through to
 * what is behind it, except on a toast. There is no hotkey on a phone.
 */
export function toastViewport<
  M,
  const C extends ReadonlyArray<Native.NoTextInput<M, unknown>> = [],
>(h: ThemedH<M>, options: ToastViewportOptions<C>) {
  const styles = toastStyles(h.reads.theme);
  const hotkey = (options.hotkey ?? ['F8']).join('+');
  return h.view
    .prop('pointerEvents', 'box-none')
    .prop(
      'accessibilityLabel',
      (options.label ?? 'Notifications ({hotkey})').replace('{hotkey}', hotkey),
    )
    .style({
      ...styles.viewport.view,
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      maxWidth: 420,
      flexDirection: 'column-reverse',
    })
    .children(...options.children);
}

const Control = Native.component({ ...ToastState.toastSpec, reads: Theme.nativeThemeReads }).make({
  ...ToastState.toastState,
  parts: (p, model) => {
    const open = ToastState.toastOpen(p.props, model);
    const horizontal = p.props.swipeDirection === 'left' || p.props.swipeDirection === 'right';
    return {
      open,
      swipe: model.swipe,
      root: p.part('view', (b) => {
        const held = Pressable(
          { view: b },
          {
            onPressIn: ToastState.ToastMessage.Paused(),
            onPressOut: ToastState.ToastMessage.Resumed(),
          },
        );
        const swiped = Pan(
          { view: b },
          {
            element: held,
            props: { axis: horizontal ? 'x' : 'y', threshold: 5, capture: false },
            onStart: () => ToastState.ToastMessage.SwipeStart(),
            onMove: ({ dx, dy }) => {
              const { x, y } = ToastSwipe.swipeDelta(p.props.swipeDirection, dx, dy);
              return ToastState.ToastMessage.SwipeMove({ x, y });
            },
            onEnd: ({ dx, dy }) => {
              const delta = ToastSwipe.swipeDelta(p.props.swipeDirection, dx, dy);
              return ToastSwipe.swipeInDirection(
                delta,
                p.props.swipeDirection,
                p.props.swipeThreshold,
              )
                ? ToastState.ToastMessage.SwipeEnd(delta)
                : ToastState.ToastMessage.SwipeCancel();
            },
            onCancel: () => ToastState.ToastMessage.SwipeCancel(),
          },
        );
        return open ? swiped : swiped.on('animationEnd', ToastState.ToastMessage.ExitEnded());
      }),
      closer: p.part('view', (b, onClick?: () => void) =>
        Pressable(
          { view: b },
          {
            onPress: () => {
              onClick?.();
              return ToastState.ToastMessage.Closed();
            },
          },
        ),
      ),
    };
  },
});

/** Where the toast is: at rest, following a swipe, or leaving. */
function placement(
  open: boolean,
  swipe: { readonly phase: string; readonly x: number; readonly y: number },
) {
  if (!open) {
    return { opacity: 0.8, transform: [{ translateX: EXIT }] };
  }
  if (swipe.phase === 'move') {
    return { opacity: 1, transform: [{ translateX: swipe.x }, { translateY: swipe.y }] };
  }
  return { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }] };
}

/**
 * Radix's `Toast` for native, as shadcn draws it. Its clock, swipe and exit
 * are Radix's: a press holds the clock, a swipe along the direction that goes
 * far enough closes it, and a toast that finished leaving reports `onExited`.
 * A foreground toast is an alert that a screen reader reads at once.
 */
export function toast<M>(
  h: ThemedH<M>,
  provider: ToastProviderConfig,
  options: ToastOptions<M, Content<M>, Parts<M>>,
) {
  const { key, variant, open, defaultOpen, onOpenChange, onExited, duration } = options;
  const styles = toastStyles(h.reads.theme);
  const destructive = variant === 'destructive';
  const type = options.type ?? 'foreground';
  const tone = destructive ? styles.destructive.text : styles.card.text;
  return Control(h, {
    key,
    props: {
      open,
      defaultOpen,
      duration: duration || provider.duration,
      type,
      label: provider.label,
      swipeDirection: provider.swipeDirection,
      swipeThreshold: provider.swipeThreshold,
    },
    onEmit: {
      OpenChange: ({ open: next }) => onOpenChange?.(next),
      Exited: () => onExited?.(),
    },
    view: (kit) => {
      const parts: Parts<M> = {
        open: kit.open,
        title: () => h.text.style({ ...tone, ...styles.title.text }),
        description: () => h.text.style({ ...tone, ...styles.description.text }),
        action: (o) =>
          kit
            .closer(h.view, o.onClick)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', o.altText || undefined)
            .style({
              ...styles.action.view,
              ...(destructive && { borderColor: h.reads.theme.onAccent }),
            }),
        close: () =>
          kit
            .closer(h.view)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Close')
            .prop('hitSlop', { top: 8, bottom: 8, left: 8, right: 8 })
            .style(styles.close.view)
            .children(
              icon(h, {
                icon: X,
                size: 16,
                color: destructive ? styles.closeDestructive.text.color : styles.close.text.color,
              }),
            ),
      };
      const placed = placement(kit.open, kit.swipe);
      return kit
        .root(
          h.view
            .prop('accessibilityRole', type === 'foreground' ? 'alert' : undefined)
            .prop('accessibilityLiveRegion', type === 'foreground' ? 'assertive' : 'polite')
            .style({
              ...styles.card.view,
              ...(destructive && styles.destructive.view),
              ...(options.error === true && styles.errorCard.view),
            })
            .pipe(
              Animation.style(
                placed,
                kit.swipe.phase === 'move' || h.reads.theme.reducedMotion === true
                  ? Animation.immediate
                  : Animation.timing({ duration: MOTION }),
                { opacity: 1, transform: [{ translateY: -ENTER }] },
              ),
            ),
        )
        .children(...options.view(parts));
    },
  });
}
