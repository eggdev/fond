import { Animation, Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxSnapCarouselOptions } from '@repo/design-system/ui/ix-snap-carousel-options';
import * as IxSnapCarouselState from '@repo/design-system/ui/ix-snap-carousel-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixSnapCarousel as ixSnapCarouselStyles } from '@repo/design-system/ui/native/styles/ix-snap-carousel';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight } from 'lucide';

const IxSnapCarouselControl = Native.component({
  ...IxSnapCarouselState.ixSnapCarouselSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => IxSnapCarouselState.initialIxSnapCarouselModel($.props),
  update: {
    Resized: ($, { width }) =>
      Math.abs($.model.slideWidth - width) < 0.5 ? $.model : $.evolve({ slideWidth: width }),
    DragMoved: ($, { delta }) => $.evolve({ dragDelta: delta }),
    DragCanceled: ($) => ($.model.dragDelta === null ? $.model : $.evolve({ dragDelta: null })),
    DragEnded: ($, { delta, velocity }) => {
      const target = IxSnapCarouselState.resolveIxSnapRelease($.props, $.model, delta, velocity);
      const current = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model).index;
      if (target === current) {
        return $.evolve({ dragDelta: null });
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
    GoTo: ($, { to }) => {
      const target = IxSnapCarouselState.clampIxSnapIndex(to, $.props.count);
      const current = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model).index;
      if (target === current) {
        return $.evolve({ dragDelta: null });
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
    Move: ($, { dir }) => {
      const scene = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model);
      const target = IxSnapCarouselState.clampIxSnapIndex(scene.index + dir, scene.total);
      if (target === scene.index) {
        return $.model;
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
  },
  parts: (p, model) => {
    const scene = IxSnapCarouselState.ixSnapCarouselScene(p.props, model);
    return {
      scene,
      viewport: p.part('view', (view) =>
        Pan(
          {
            view: view.on('layout', ({ layout }) =>
              IxSnapCarouselState.ixSnapCarouselMessage.Resized({
                width: Math.max(0, layout.width - p.props.peek * 2),
              }),
            ),
          },
          {
            props: { axis: 'x', threshold: 5, capture: false },
            onMove: (g) => IxSnapCarouselState.ixSnapCarouselMessage.DragMoved({ delta: g.dx }),
            onEnd: (g) =>
              IxSnapCarouselState.ixSnapCarouselMessage.DragEnded({ delta: g.dx, velocity: g.vx }),
            onCancel: () => IxSnapCarouselState.ixSnapCarouselMessage.DragCanceled(),
          },
        ),
      ),
      dot: p.part('view', (view, index: number, active: boolean) =>
        Pressable(
          { view },
          { onPress: IxSnapCarouselState.ixSnapCarouselMessage.GoTo({ to: index }) },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Go to slide ${index + 1}`)
          .prop('accessibilityState', { selected: active }),
      ),
      nav: p.part('view', (view, dir: number, enabled: boolean, label: string) =>
        Pressable(
          { view },
          {
            onPress: IxSnapCarouselState.ixSnapCarouselMessage.Move({ dir }),
            props: { disabled: !enabled, pressedStyle: { opacity: 0.85 } },
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled: !enabled }),
      ),
    };
  },
});

/** `<IxSnapCarousel>`: a snap-aligned slide track with prev/next buttons, indicator dots and pan gestures. */
export function ixSnapCarousel<M>(
  h: ThemedH<M>,
  options: IxSnapCarouselOptions<M, Native.NoTextInput<M>>,
) {
  const styles = ixSnapCarouselStyles(h.reads.theme);
  const gap = options.gap ?? 12;
  const peek = options.peek ?? 0;
  const prevLabel = options.prevLabel ?? 'Previous slide';
  const nextLabel = options.nextLabel ?? 'Next slide';
  const { slides } = options;

  return IxSnapCarouselControl(h, {
    key: options.key,
    props: {
      count: slides.length,
      ...(options.index === undefined ? {} : { index: options.index }),
      defaultIndex: options.defaultIndex ?? 0,
      gap,
      peek,
    },
    onEmit: {
      IndexChanged: ({ index }) => options.onIndexChange?.(index),
    },
    view: ({ scene, viewport, dot, nav }) => {
      const transition =
        scene.dragging || h.reads.theme.reducedMotion
          ? Animation.immediate
          : Animation.timing({ duration: 220 });
      return h.view
        .prop('role', 'region')
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(
          viewport(
            h.view.style({
              ...styles.viewport.view,
              paddingLeft: peek,
              paddingRight: peek,
            }),
          ).children(
            h.view
              .style({ ...styles.track.view, gap })
              .pipe(Animation.style({ transform: [{ translateX: scene.offset }] }, transition))
              .children(
                slides.map((slide, index) =>
                  h.view
                    .key(`slide-${index}`)
                    .prop('role', 'group')
                    .prop('accessibilityLabel', `${index + 1} of ${scene.total}`)
                    .style({
                      ...styles.slide.view,
                      opacity: index === scene.shown ? 1 : 0.55,
                      transform: [{ scale: index === scene.shown ? 1 : 0.96 }],
                    })
                    .children(slide),
                ),
              ),
          ),
          h.view.style(styles.footer.view).children(
            h.view.style(styles.dots.view).children(
              slides.map((_, index) =>
                dot(h.view.key(`dot-${index}`), index, index === scene.index)
                  .style(styles.dotButton.view)
                  .children(
                    h.view.style({
                      ...styles.dotBar.view,
                      ...(index === scene.shown && styles.dotBarActive.view),
                      opacity: index === scene.shown ? 1 : 0.45,
                      transform: [{ scaleX: index === scene.shown ? 1 : 0.5 }],
                    }),
                  ),
              ),
            ),
            h.view.style(styles.controls.view).children(
              nav(h.view.key('prev'), -1, scene.canPrev, prevLabel)
                .style({
                  ...styles.navButton.view,
                  ...(!scene.canPrev && styles.navButtonDisabled.view),
                })
                .children(icon(h, { icon: ChevronLeft, size: 14, color: h.reads.theme.fg })),
              nav(h.view.key('next'), 1, scene.canNext, nextLabel)
                .style({
                  ...styles.navButton.view,
                  ...(!scene.canNext && styles.navButtonDisabled.view),
                })
                .children(icon(h, { icon: ChevronRight, size: 14, color: h.reads.theme.fg })),
            ),
          ),
        );
    },
  });
}
