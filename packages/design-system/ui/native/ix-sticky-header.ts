import * as Native from '@effect/ui-native/Native';
import type { IxStickyHeaderOptions } from '@repo/design-system/ui/ix-sticky-header-options';
import * as IxStickyHeaderState from '@repo/design-system/ui/ix-sticky-header-state';
import { ixStickyHeader as ixStickyHeaderStyles } from '@repo/design-system/ui/native/styles/ix-sticky-header';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxStickyHeaderControl = Native.component(IxStickyHeaderState.ixStickyHeaderSpec).make({
  init: () => ({ condensed: false, progress: 0 }),
  update: {
    Scrolled: ($, { scrollTop }) => {
      const progress = IxStickyHeaderState.condenseProgress(scrollTop, $.props.range);
      const condensed = progress >= 1;
      if (progress === $.model.progress && condensed === $.model.condensed) {
        return $.model;
      }
      return $.evolve({ progress, condensed });
    },
    Condensed: ($, { value }) =>
      $.model.condensed === value
        ? $.model
        : $.evolve({ condensed: value, progress: value ? 1 : 0 }),
  },
  parts: (p, model) => ({
    condensed: model.condensed,
    progress: model.progress,
    scroller: p.part('scroll', (scroll) =>
      scroll
        .scrollEventThrottle(16)
        .on('scroll', ({ y }) =>
          IxStickyHeaderState.ixStickyHeaderMessage.Scrolled({ scrollTop: y }),
        ),
    ),
  }),
});

export function ixStickyHeader<M, R = never>(
  h: ThemedH<M>,
  options: IxStickyHeaderOptions<Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = ixStickyHeaderStyles(h.reads.theme);
  const { tall, travel, range } = IxStickyHeaderState.stickyHeaderMetrics(
    options.expandedHeight ?? 68,
    options.compactHeight ?? 48,
  );
  const maxHeight = options.maxHeight ?? 320;

  return IxStickyHeaderControl(h, {
    key: options.key,
    props: { tall, travel, range },
    view: (parts) => {
      const frame = IxStickyHeaderState.stickyHeaderFrame(parts.progress, tall, travel);
      const plateHeight = tall * frame.plateScaleY;

      return h.view.style(styles.card.view).children(
        parts
          .scroller(
            h.scroll.key('scroller').prop('accessibilityLabel', options.title).style({ maxHeight }),
          )
          .children(
            h.view.key('spacer').prop('accessibilityElementsHidden', true).style({ height: tall }),
            options.children,
          ),
        h.view
          .key('header')
          .prop('pointerEvents', 'box-none')
          .prop('accessibilityRole', 'header')
          .prop('accessibilityLabel', options.title)
          .prop('accessibilityState', { expanded: !parts.condensed })
          .style({ ...styles.header.view, height: tall })
          .children(
            h.view
              .key('plate')
              .prop('pointerEvents', 'none')
              .prop('accessibilityElementsHidden', true)
              .style({ ...styles.plate.view, height: plateHeight }),
            h.view
              .key('edge-line')
              .prop('pointerEvents', 'none')
              .prop('accessibilityElementsHidden', true)
              .style({
                ...styles.edgeLine.view,
                opacity: frame.edgeOpacity,
                transform: [{ translateY: frame.edgeY }],
              }),
            h.view
              .key('row')
              .prop('pointerEvents', 'box-none')
              .style(styles.row.view)
              .children(
                options.leading !== undefined &&
                  h.view.key('leading').style(styles.leading.view).children(options.leading),
                h.view
                  .key('titles')
                  .style(styles.titles.view)
                  .children(
                    h.view
                      .key('big')
                      .style({
                        opacity: frame.bigOpacity,
                        transform: [{ translateY: frame.bigY }, { scale: frame.bigScale }],
                      })
                      .children(
                        h.text
                          .prop('numberOfLines', 1)
                          .style(styles.titleBig.text)
                          .children(options.title),
                        options.subtitle !== undefined &&
                          h.text
                            .prop('numberOfLines', 1)
                            .style(styles.subtitle.text)
                            .children(options.subtitle),
                      ),
                    h.text
                      .key('small')
                      .prop('numberOfLines', 1)
                      .prop('accessibilityElementsHidden', true)
                      .style({
                        ...styles.titleSmall.text,
                        opacity: frame.smallOpacity,
                        transform: [{ translateY: frame.smallY }],
                      })
                      .children(options.title),
                  ),
                options.actions !== undefined &&
                  h.view.key('actions').style(styles.actions.view).children(options.actions),
              ),
          ),
      );
    },
  });
}
