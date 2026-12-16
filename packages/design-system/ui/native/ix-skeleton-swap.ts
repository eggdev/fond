import * as Native from '@effect/ui-native/Native';
import type { IxSkeletonSwapOptions } from '@repo/design-system/ui/ix-skeleton-swap-options';
import * as IxSkeletonSwapState from '@repo/design-system/ui/ix-skeleton-swap-state';
import { ixSkeletonSwap as ixSkeletonSwapStyles } from '@repo/design-system/ui/native/styles/ix-skeleton-swap';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxSkeletonSwapControl = Native.component(IxSkeletonSwapState.ixSkeletonSwapSpec).make({
  ...IxSkeletonSwapState.ixSkeletonSwapState,
  parts: (p, model) => ({
    showSkeleton: model.visible,
    busy: !p.props.ready,
  }),
});

/** Content that replaces a skeleton of the same height without a layout shift. */
export function ixSkeletonSwap<M, R = never>(
  h: ThemedH<M>,
  options: IxSkeletonSwapOptions<Exclude<View.Content<M, R>, View.Text>>,
) {
  const {
    key,
    ready,
    children,
    lines = 3,
    lineHeight = 21,
    barHeight = 9,
    reserve,
    delay = 120,
    minVisible = 380,
    label,
    skeleton,
    className,
  } = options;
  const styles = ixSkeletonSwapStyles(h.reads.theme);
  const box = reserve ?? lines * lineHeight;

  return IxSkeletonSwapControl(h, {
    key,
    props: { ready, delay, minVisible },
    view: (parts) => {
      const show = parts.showSkeleton;
      const root = h.view
        .style({ ...styles.root.view, height: box })
        .prop('accessibilityState', { busy: parts.busy })
        .prop('accessibilityLabel', label);
      const withClass = className ? root.prop('className', className) : root;
      return withClass.children(
        h.view
          .key('body')
          .style({
            ...styles.body.view,
            opacity: show ? 0 : 1,
          })
          .prop('pointerEvents', show ? 'none' : 'auto')
          .prop('accessibilityElementsHidden', show)
          .children(children),
        show &&
          h.view
            .key('skeleton')
            .style(styles.skeletonOverlay.view)
            .prop('pointerEvents', 'none')
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no-hide-descendants')
            .children(
              skeleton ??
                h.view.style(styles.lines.view).children(
                  globalThis.Array.from({ length: lines }, (_, i) =>
                    h.view
                      .key(`line-${i}`)
                      .style({ ...styles.lineRow.view, height: lineHeight })
                      .children(
                        h.view.style({
                          ...styles.bar.view,
                          height: barHeight,
                          width: `${IxSkeletonSwapState.skeletonLineWidth(i, lines)}%`,
                        }),
                      ),
                  ),
                ),
            ),
      );
    },
  });
}
