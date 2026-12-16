import * as Native from '@effect/ui-native/Native';
import { nativeSonnerToast } from '@repo/design-system/ui/native/internal/sonner-toast';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import type { SonnerToasterProps } from '@repo/design-system/ui/sonner-options';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import type { SonnerMessage } from '@repo/design-system/ui/sonner-state';

/** The `h` that a toast's view function gets. */
export type SonnerHost = ThemedH<typeof SonnerMessage.Type>;
const DEFAULT_POSITION = 'bottom-right';

/** An inset as points: a number, or a string in points ("16px"); anything else keeps the default. */
function points(value: string | number, fallback: number) {
  if (typeof value === 'number') {
    return value;
  }
  const parsed = Number(value.replace(/px$/u, ''));
  return value.endsWith('px') && Number.isFinite(parsed) ? parsed : fallback;
}

const Control = Native.component({ ...SonnerState.sonnerSpec, reads: Theme.nativeThemeReads }).make(
  {
    init: () => SonnerState.sonnerState.init(),
    update: SonnerState.sonnerState.update,
    subscriptions: SonnerState.sonnerState.subscriptions,
    view: (h, model) => {
      const { options } = h.props;
      const position = options.position ?? DEFAULT_POSITION;
      const visible = options.visibleToasts ?? SonnerGeometry.sonner.visibleToasts;
      const gap = options.gap ?? SonnerGeometry.sonner.gap;
      const insets = SonnerGeometry.sonnerInsets(
        options.mobileOffset ?? options.offset ?? SonnerGeometry.sonner.mobileOffset,
        SonnerGeometry.sonner.mobileOffset,
      );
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
      return h.view
        .prop('pointerEvents', 'box-none')
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100 })
        .children(
          positions.map((at, positionIndex) => {
            const [side, edge] = at.split('-');
            const here = mine.filter(({ toast }) =>
              toast.position === undefined ? positionIndex === 0 : toast.position === at,
            );
            const top = side === 'top';
            const align = { left: 'flex-start', right: 'flex-end', center: 'center' } as const;
            return h.view
              .key(at)
              .prop('pointerEvents', 'box-none')
              .style({
                position: 'absolute',
                height: 0,
                left: points(insets.left, SonnerGeometry.sonner.mobileOffset),
                right: points(insets.right, SonnerGeometry.sonner.mobileOffset),
                [top ? 'top' : 'bottom']: points(
                  top ? insets.top : insets.bottom,
                  SonnerGeometry.sonner.mobileOffset,
                ),
                alignItems: align[edge === 'left' || edge === 'center' ? edge : 'right'],
              })
              .children(
                here.map((entry, index) =>
                  nativeSonnerToast(
                    h,
                    {
                      options,
                      model,
                      position: at,
                      length: here.length,
                      gap,
                      visible,
                      frontHeight,
                      directions: options.swipeDirections ?? at.split('-'),
                    },
                    entry,
                    index,
                  ),
                ),
              );
          }),
        );
    },
  },
);

/**
 * Sonner's Toaster for native: draw the toasts that `toast(...)` raises over
 * the screen. It stacks them at an edge, a press on the stack opens it and
 * another closes it, a toast closes after four seconds unless the stack is
 * open or pressed, and a swipe or the close button dismisses it. Mount one
 * of it per screen, last in the root view so it draws above the rest.
 */
export function sonner<M>(h: ThemedH<M>, props: SonnerToasterProps<SonnerHost> = {}) {
  const { key, ...options } = props;
  return Control(h, { ...(key === undefined ? {} : { key }), props: { options } });
}
