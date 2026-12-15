import * as Native from '@effect/ui-native/Native';
import { scrollFadeList as scrollFadeListStyles } from '@repo/design-system/ui/native/styles/micro-craft';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScrollFadeListOptions } from '@repo/design-system/ui/scroll-fade-list-options';
import * as ScrollFadeListState from '@repo/design-system/ui/scroll-fade-list-state';

/** Native draws no gradient in a style, so each fade is bands of the card color that thin out toward the list. */
const BAND_OPACITY = [0.94, 0.72, 0.46, 0.2];

const ScrollFadeListControl = Native.component(ScrollFadeListState.scrollFadeListSpec).make({
  init: () => ScrollFadeListState.scrollFadeListInit(),
  update: {
    Scrolled: ($, { top, content, view }) => $.evolve({ top, content, view }),
    Resized: ($, { content, view }) =>
      content === $.model.content && view === $.model.view ? $.model : $.evolve({ content, view }),
  },
  parts: (p, model) => ({
    ...ScrollFadeListState.deriveScrollFadeList(p.props, model),
    viewport: p.part('scroll', (scroll) =>
      scroll
        .scrollEventThrottle(16)
        .on('scroll', ({ y, contentHeight, height }) =>
          ScrollFadeListState.scrollFadeListMessage.Scrolled({
            top: y,
            content: contentHeight,
            view: height,
          }),
        )
        .on('layout', ({ layout }) =>
          ScrollFadeListState.scrollFadeListMessage.Resized({
            content: model.content,
            view: layout.height,
          }),
        )
        .on('contentSizeChange', ({ height }) =>
          ScrollFadeListState.scrollFadeListMessage.Resized({ content: height, view: model.view }),
        ),
    ),
  }),
});

export function scrollFadeList<M>(h: ThemedH<M>, options: ScrollFadeListOptions) {
  const styles = scrollFadeListStyles(h.reads.theme);
  const last = options.items.length - 1;
  const bands = (edge: 'top' | 'bottom') =>
    (edge === 'top' ? BAND_OPACITY : BAND_OPACITY.toReversed()).map((opacity, index) =>
      h.view.key(`${edge}-${index}`).style({ ...styles.fadeBand.view, opacity }),
    );
  return ScrollFadeListControl(h, {
    key: options.key,
    props: { fadeHeight: options.fadeHeight ?? ScrollFadeListState.SCROLL_FADE_HEIGHT },
    view: (parts) =>
      h.view.style(styles.card.view).children(
        parts
          .viewport(h.scroll)
          .key('viewport')
          .prop('accessibilityRole', 'list')
          .prop('accessibilityLabel', options.label ?? 'List')
          .style({
            ...styles.viewport.view,
            height: options.height ?? ScrollFadeListState.SCROLL_FADE_VIEW,
          })
          .children(
            options.items.map((item, index) =>
              h.view
                .key(item.id)
                .prop('accessible', true)
                .prop('accessibilityLabel', item.label)
                .style({ ...styles.row.view, ...(index === last && styles.row.last) })
                .children(
                  item.badge !== undefined &&
                    h.view
                      .key('badge')
                      .prop('accessibilityElementsHidden', true)
                      .style(styles.badge.view)
                      .children(h.text.style(styles.badge.text).children(item.badge)),
                  h.text.key('label').style(styles.label.text).children(item.label),
                ),
            ),
          ),
        h.view
          .key('fade-top')
          .prop('pointerEvents', 'none')
          .prop('accessibilityElementsHidden', true)
          .style({ ...styles.fade.view, top: 0, right: 0, height: parts.top })
          .children(bands('top')),
        h.view
          .key('fade-bottom')
          .prop('pointerEvents', 'none')
          .prop('accessibilityElementsHidden', true)
          .style({ ...styles.fade.view, bottom: 0, right: 0, height: parts.bottom })
          .children(bands('bottom')),
      ),
  });
}
