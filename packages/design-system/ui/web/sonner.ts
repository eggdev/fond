import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import type { SonnerToasterProps } from '@repo/design-system/ui/sonner-options';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import type { SonnerMessage } from '@repo/design-system/ui/sonner-state';
import { sonnerWeb } from '@repo/design-system/ui/web/internal/sonner-motion.stylex';
import * as SonnerMounts from '@repo/design-system/ui/web/internal/sonner-mounts';
import { sonnerToast } from '@repo/design-system/ui/web/internal/sonner-toast';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

/** The `h` that a toast's view function gets. */
export type SonnerHost = Html.H<typeof SonnerMessage.Type>;
const DEFAULT_POSITION = 'bottom-right';
const DEFAULT_HOTKEY = ['altKey', 'KeyT'];

const css = (value: string | number) => (typeof value === 'number' ? `${value}px` : value);

/** A custom `offset` moves the stack off the edges it sits against. */
function placed(offset: SonnerToasterProps['offset'], top: boolean, edge: string | undefined) {
  if (offset === undefined) {
    return {};
  }
  const insets = SonnerGeometry.sonnerInsets(offset, SonnerGeometry.sonner.viewportOffset);
  return {
    [top ? 'top' : 'bottom']: css(top ? insets.top : insets.bottom),
    ...(edge === 'right' && { right: css(insets.right) }),
    ...(edge === 'left' && { left: css(insets.left) }),
  };
}

const Control = Html.component(SonnerState.sonnerSpec).make({
  init: () => SonnerState.sonnerState.init(),
  update: SonnerState.sonnerState.update,
  subscriptions: SonnerState.sonnerState.subscriptions,
  view: (h, model) => {
    const { options } = h.props;
    const position = options.position ?? DEFAULT_POSITION;
    const hotkey = options.hotkey ?? DEFAULT_HOTKEY;
    const hotkeyLabel = hotkey.join('+').replaceAll('Key', '').replaceAll('Digit', '');
    const visible = options.visibleToasts ?? SonnerGeometry.sonner.visibleToasts;
    const gap = options.gap ?? SonnerGeometry.sonner.gap;
    // A toaster with an id takes the toasts for that id; one without takes the rest.
    const mine = model.entries.filter(({ toast }) =>
      options.id === undefined ? toast.toasterId === undefined : toast.toasterId === options.id,
    );
    const positions = [
      ...new Set([
        position,
        ...mine.flatMap(({ toast }) => (toast.position === undefined ? [] : [toast.position])),
      ]),
    ];
    const frontHeight = model.heights[0]?.height ?? 0;
    return h.section
      .attrs({
        'aria-label': `${options.containerAriaLabel ?? 'Notifications'} ${hotkeyLabel}`,
        tabindex: '-1',
        'aria-live': 'polite',
        'aria-relevant': 'additions text',
        'aria-atomic': 'false',
      })
      .onMount(SonnerMounts.sonnerRootMount({ hotkey }))
      .children(
        mine.length !== 0 &&
          positions.map((at, positionIndex) => {
            const [side, edge] = at.split('-');
            const here = mine.filter(({ toast }) =>
              toast.position === undefined ? positionIndex === 0 : toast.position === at,
            );
            const same = (toast: (typeof mine)[number]['toast']) =>
              mine.filter((other) => other.toast.position === toast.position).length;
            return h.ol
              .key(at)
              .attrs({
                tabindex: '-1',
                'data-sonner-toaster': 'true',
                'data-y-position': side,
                'data-x-position': edge,
              })
              .class(
                stylex.props(
                  sonnerWeb.toaster,
                  side === 'top' ? sonnerWeb.top : sonnerWeb.bottom,
                  edge === 'left' && sonnerWeb.left,
                  edge === 'right' && sonnerWeb.right,
                  edge === 'center' && sonnerWeb.center,
                ).className,
                options.className,
              )
              .style(placed(options.offset, side === 'top', edge))
              .onMount(SonnerMounts.sonnerListMount({ interacting: model.interacting }))
              .children(
                here.map((entry, index) =>
                  sonnerToast(
                    h,
                    {
                      options,
                      model,
                      position: at,
                      length: same(entry.toast),
                      gap,
                      visible,
                      frontHeight,
                      directions: options.swipeDirections ?? at.split('-'),
                    },
                    entry,
                    index,
                  ).key(`toast-${entry.toast.id}`),
                ),
              );
          }),
      );
  },
});

/**
 * Sonner's Toaster: draw the toasts that `toast(...)` raises. It stacks them
 * at a corner of the page, opens the stack under the pointer, closes a toast
 * after four seconds unless the stack is open or a toast is pressed, and
 * dismisses a toast that is swiped or closed. Mount one of it per view.
 */
export function sonner<M>(h: Html.H<M>, props: SonnerToasterProps<SonnerHost> = {}) {
  const { key, ...options } = props;
  return Control(h, { ...(key === undefined ? {} : { key }), props: { options } });
}
