import { Pan, Vibration } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { SliderOptions, SliderDetentsOptions } from '@repo/design-system/ui/choice-options';
import { range } from '@repo/design-system/ui/native/styles/range';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as RangeState from '@repo/design-system/ui/range-state';
import { Command, Component } from 'effect/ui';

const definition = Native.component(RangeState.rangeSpec);
const withHaptics = definition.update(($, msg) => {
  const next = RangeState.rangeState.update($, msg);
  if (
    $.props.haptic &&
    'emitted' in next &&
    next.emitted.some(
      (e) => e._tag === 'Changed' && e.values.some((value) => $.props.stops.includes(value)),
    )
  ) {
    return next.run(Vibration.Vibrate.make({ duration: 6 }).pipe(Command.as(Component.noop)));
  }
  return next;
});
const Control = definition.make({
  init: RangeState.rangeState.init,
  update: withHaptics,
  parts: (p, m) => ({
    values: p.props.values ?? m.values,
    length: m.length,
    held: m.active >= 0,
    root: p.part('view', (view) => {
      const { vertical, disabled, detent } = p.props;
      const inset = detent ? 9 : 10;
      const travel = Math.max(0, m.length - 2 * inset);
      const points = (n: number) => (travel > 0 ? (n - inset) / travel : 0);
      const track = view.on('layout', ({ layout }) =>
        RangeState.RangeMessage.Measure({ length: vertical ? layout.height : layout.width }),
      );
      if (disabled) {
        return track;
      }
      return Pan(
        { view: track },
        {
          props: { threshold: 0, axis: vertical ? 'y' : 'x', capture: true },

          onMove: (g) =>
            RangeState.RangeMessage.Delta({
              points: travel > 0 ? ((vertical ? g.dy : g.dx) * m.length) / travel : 0,
            }),
          onEnd: () => RangeState.RangeMessage.End(),
          onCancel: () => RangeState.RangeMessage.Cancel(),
        },
      )
        .on('pointerDown', (e) =>
          RangeState.RangeMessage.Down({
            fraction: points(vertical ? e.offsetY : e.offsetX),
            index: -1,
          }),
        )
        .on('pointerMove', (e) =>
          RangeState.RangeMessage.Move({ fraction: points(vertical ? e.offsetY : e.offsetX) }),
        )
        .on('pointerUp', () => RangeState.RangeMessage.End())
        .on('pointerCancel', () => RangeState.RangeMessage.Cancel());
    }),
    thumb: p.part('view', (view, index: number) =>
      view.on('accessibilityAction', ({ actionName }) =>
        actionName === 'increment' || actionName === 'decrement'
          ? RangeState.RangeMessage.Key({ index, key: actionName, shift: false })
          : undefined,
      ),
    ),
  }),
});
export function slider<M>(
  h: ThemedH<M>,
  options: SliderOptions<M>,
  detent?: SliderDetentsOptions<M>,
) {
  const props = RangeState.rangeProps(options, detent);
  const styles = range(h.reads.theme);
  const info = detent && RangeState.detentDetails(detent);
  return Control(h, {
    key: options.key,
    props,
    onEmit: {
      Changed: ({ values }) => options.onValueChange?.([...values]),
      Committed: ({ values }) => options.onValueCommit?.([...values]),
    },
    view: (p) => {
      const positions = p.values.map((n) => RangeState.percent(n, props.min, props.max));
      // One thumb unless `thumbs` asks for more, as on the web; the fill still spans every value.
      const drawn = Math.max(1, Math.min(options.thumbs ?? 1, positions.length));
      const near = positions.length > 1 ? Math.min(...positions) : 0;
      const far = positions.length ? Math.max(...positions) : 0;
      const low = props.reversed ? 100 - far : near;
      const high = props.reversed ? near : 100 - far;
      const thumbSize = detent ? 18 : 20;
      const { vertical } = props;
      const frame = vertical
        ? { ...styles.vertical.view, width: 32 }
        : { height: detent ? 36 : 32 };
      const rail = vertical
        ? { left: 12, right: 12, top: 0, bottom: 0 }
        : { top: detent ? 9 : 12, bottom: undefined, height: detent ? 10 : 8 };
      const fill = vertical
        ? { top: `${low}%` as const, bottom: `${high}%` as const, left: 0, right: 0 }
        : { left: `${low}%` as const, right: `${high}%` as const };
      return p
        .root(h.view)
        .style({ ...styles.root.view, ...frame })
        .children(
          h.view
            .prop('pointerEvents', 'none')
            .style({ ...styles.track.view, ...(detent && styles.detentTrack.view), ...rail })
            .children(h.view.style({ ...styles.fill.view, ...fill })),
          ...positions.slice(0, drawn).map((position, index) => {
            const at = props.reversed ? 100 - position : position;
            const along = ((p.length - thumbSize) * at) / 100;
            const coords = vertical
              ? { left: 6, top: along }
              : { left: along, top: detent ? 4 : 6 };
            return p
              .thumb(h.view, index)
              .key(String(index))
              .prop('pointerEvents', 'none')
              .prop('accessible', true)
              .prop('accessibilityRole', 'adjustable')
              .prop(
                'accessibilityLabel',
                RangeState.thumbLabel(options.attrs?.['aria-label'], index, positions.length),
              )
              .prop('accessibilityState', { disabled: props.disabled })
              .prop('accessibilityValue', {
                min: props.min,
                max: props.max,
                now: p.values[index],
                text: info?.valueText,
              })
              .prop(
                'accessibilityActions',
                props.disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }],
              )
              .style({
                ...styles.thumb.view,
                ...(detent && styles.detentThumb.view),
                ...coords,
                ...(props.disabled && styles.disabled.view),
              });
          }),
          ...(detent
            ? props.stops.map((stop) =>
                h.view
                  .key(`detent-${stop}`)
                  .prop('pointerEvents', 'none')
                  .prop('accessible', false)
                  .style({
                    ...styles.tick.view,
                    left:
                      8 + ((p.length - 18) * RangeState.percent(stop, props.min, props.max)) / 100,
                  }),
              )
            : []),
        );
    },
  });
}
