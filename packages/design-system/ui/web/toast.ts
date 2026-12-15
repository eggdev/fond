import { toast as styles } from '@repo/design-system/ui/styles/toast';
import type {
  ToastOptions,
  ToastParts,
  ToastProviderConfig,
  ToastProviderOptions,
  ToastViewportOptions,
} from '@repo/design-system/ui/toast-options';
import * as ToastState from '@repo/design-system/ui/toast-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { toastMarker, toastWeb } from '@repo/design-system/ui/web/internal/toast-motion.stylex';
import { toastMount } from '@repo/design-system/ui/web/internal/toast-mount';
import * as ToastViewportMount from '@repo/design-system/ui/web/internal/toast-viewport-mount';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { X } from 'lucide';

/** Radix's `ToastProvider`: the options the viewport and the toasts share. */
export function toastProvider(options: ToastProviderOptions = {}) {
  return ToastState.toastProvider(options);
}

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Button<M> = ReturnType<Html.H<M>['button']['attr']>;
type Parts<M> = ToastParts<Div<M>, Button<M>>;
type Content<M> = View.Children<M, never>;

/**
 * Radix's `ToastViewport`: the landmark region and the list that holds the
 * toasts, with the F8 hotkey, the pause on hover and focus, and the tab order
 * through the toasts.
 */
export function toastViewport<M>(h: Html.H<M>, options: ToastViewportOptions<Content<M>>) {
  const hotkey = options.hotkey ?? ['F8'];
  const name = hotkey.join('+').replaceAll('Key', '').replaceAll('Digit', '');
  const label = (options.label ?? 'Notifications ({hotkey})').replace('{hotkey}', name);
  const filled = options.children.length > 0;
  const stop = (key: string) =>
    h.span.key(key).attrs({ tabindex: '0' }).class(stylex.props(toastWeb.hidden).className);
  return h.div
    .attrs({ role: 'region', 'aria-label': label, tabindex: '-1' })
    .style({ pointerEvents: filled ? undefined : 'none' })
    .onMount(ToastViewportMount.toastViewportMount({ hotkey: hotkey.join('+') }))
    .children(
      filled && stop('head'),
      h.ol
        .key('viewport')
        .attrs({ tabindex: '-1' })
        .class(stylex.props(styles.viewport, toastWeb.viewport).className, options.className)
        .children(options.children),
      filled && stop('tail'),
    );
}

const Control = Html.component(ToastState.toastSpec).make({
  ...ToastState.toastState,
  parts: (p, model) => ({
    open: ToastState.toastOpen(p.props, model),
    swipe: model.swipe,
    root: p.part('li', (b) =>
      b
        .attrs({
          tabindex: '0',
          'data-state': ToastState.toastOpen(p.props, model) ? 'open' : 'closed',
          'data-swipe': model.swipe.phase === 'none' ? undefined : model.swipe.phase,
          'data-swipe-direction': p.props.swipeDirection,
          'data-radix-collection-item': '',
        })
        .onMount(
          toastMount({
            open: ToastState.toastOpen(p.props, model),
            swipeDirection: p.props.swipeDirection,
            swipeThreshold: p.props.swipeThreshold,
            label: p.props.label,
            announce: ToastState.announcement(p.props.type),
          }),
        ),
    ),
    closer: p.part('button', (b) => b.on('click', ToastState.ToastMessage.Closed())),
  }),
});

/** Where a swipe has moved the toast, as the transform and the point its exit starts from. */
function swipeStyle(swipe: { readonly phase: string; readonly x: number; readonly y: number }) {
  if (swipe.phase === 'move' || swipe.phase === 'end') {
    return { transform: `translate(${swipe.x}px, ${swipe.y}px)` };
  }
  return {};
}

/**
 * Radix's `Toast` as shadcn draws it. Its clock, swipe, Escape, exit
 * animation and announcement are Radix's. A toast that finished its exit
 * animation reports `onExited`, and whoever draws it stops.
 */
export function toast<M>(
  h: Html.H<M>,
  provider: ToastProviderConfig,
  options: ToastOptions<M, Content<M>, Parts<M>>,
) {
  const { key, variant, className, open, defaultOpen, onOpenChange, onExited, duration } = options;
  const destructive = variant === 'destructive';
  const type = options.type ?? 'foreground';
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
      const ended = kit.swipe.phase === 'end';
      const parts: Parts<M> = {
        open: kit.open,
        title: (o = {}) => h.div.class(stylex.props(styles.title).className, o.className),
        description: (o = {}) =>
          h.div.class(stylex.props(styles.description).className, o.className),
        action: (o) =>
          kit
            .closer(
              h.button
                .attrs({
                  type: 'button',
                  'data-radix-toast-announce-exclude': '',
                  'data-radix-toast-announce-alt': o.altText || undefined,
                })
                .on('click', () => ToastState.nothing(o.onClick)),
            )
            .class(
              stylex.props(
                styles.action,
                toastWeb.action,
                destructive && toastWeb.actionDestructive,
              ).className,
              o.className,
            ),
        close: (o = {}) =>
          kit
            .closer(
              h.button.attrs({
                type: 'button',
                'toast-close': '',
                'aria-label': 'Close',
                'data-radix-toast-announce-exclude': '',
              }),
            )
            .class(
              stylex.props(
                styles.close,
                toastWeb.close,
                destructive && styles.closeDestructive,
                destructive && toastWeb.closeDestructive,
              ).className,
              o.className,
            )
            .children(icon(h, { icon: X, size: 16 })),
      };
      return kit
        .root(
          h.li
            .class(
              stylex.props(
                toastMarker,
                styles.card,
                destructive && styles.destructive,
                options.error === true && styles.errorCard,
                toastWeb.card,
                kit.open && toastWeb.open,
                !kit.open && toastWeb.closed,
                kit.swipe.phase === 'move' && toastWeb.moving,
                kit.swipe.phase === 'cancel' && toastWeb.settled,
              ).className,
              className,
            )
            .style({
              ...swipeStyle(kit.swipe),
              ...(ended ? { '--toast-exit-from': `${kit.swipe.x}px` } : {}),
            }),
        )
        .children(options.view(parts));
    },
  });
}
