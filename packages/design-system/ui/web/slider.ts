import type { SliderOptions, SliderDetentsOptions } from '@repo/design-system/ui/choice-options';
import * as RangeState from '@repo/design-system/ui/range-state';
import { range } from '@repo/design-system/ui/styles/range';
import { rangeDetent } from '@repo/design-system/ui/web/internal/range-detent.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const Drag = Mount.makeStream(
  'DesignSystemSliderDrag',
  {
    args: {
      vertical: Schema.Boolean,
      detent: Schema.Boolean,
      disabled: Schema.Boolean,
      mark: Schema.optional(Schema.Number),
    },
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof RangeState.RangeMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let props = first;
        let pointer: number | undefined;

        const fraction = (e: PointerEvent) => {
          const bounds = node.getBoundingClientRect();
          const width = props.vertical ? bounds.height : bounds.width;
          const inset = props.detent ? 9 : 10;
          const offset = props.vertical ? e.clientY - bounds.top : e.clientX - bounds.left;
          return width > 2 * inset ? (offset - inset) / (width - 2 * inset) : 0;
        };
        const down = (e: PointerEvent) => {
          if (props.disabled || e.button !== 0 || pointer !== undefined) {
            return;
          }
          e.preventDefault();
          pointer = e.pointerId;
          node.setPointerCapture(pointer);
          const target =
            e.target instanceof HTMLElement
              ? e.target.closest<HTMLElement>('[role="slider"]')
              : null;
          const items = [...node.querySelectorAll<HTMLElement>('[role="slider"]')];
          const index = target ? items.indexOf(target) : -1;
          const coordinate = props.vertical ? e.clientY : e.clientX;
          const distance = (item: HTMLElement) => {
            const box = item.getBoundingClientRect();
            return Math.abs(
              (props.vertical ? box.top + box.height / 2 : box.left + box.width / 2) - coordinate,
            );
          };
          let nearest = target;
          if (!nearest) {
            let closest = Infinity;
            for (const item of items) {
              const gap = distance(item);
              if (gap < closest) {
                nearest = item;
                closest = gap;
              }
            }
          }
          nearest?.focus({ preventScroll: true });
          Queue.offerUnsafe(queue, RangeState.RangeMessage.Down({ fraction: fraction(e), index }));
        };
        const move = (e: PointerEvent) => {
          if (e.pointerId === pointer) {
            Queue.offerUnsafe(queue, RangeState.RangeMessage.Move({ fraction: fraction(e) }));
          }
        };
        const release = (e: PointerEvent) => {
          if (e.pointerId !== pointer) {
            return;
          }
          pointer = undefined;
          Queue.offerUnsafe(
            queue,
            e.type === 'pointercancel'
              ? RangeState.RangeMessage.Cancel()
              : RangeState.RangeMessage.End(),
          );
        };
        node.addEventListener('pointerdown', down);
        node.addEventListener('pointermove', move);
        node.addEventListener('pointerup', release);
        node.addEventListener('pointercancel', release);
        node.addEventListener('lostpointercapture', release);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointerdown', down);
            node.removeEventListener('pointermove', move);
            node.removeEventListener('pointerup', release);
            node.removeEventListener('pointercancel', release);
            node.removeEventListener('lostpointercapture', release);
          }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.mark !== undefined && next.mark !== props.mark) {
              navigator.vibrate?.(6);
            }
            props = next;
          }),
        );
      }),
    ),
);
const keyboardKeys = new Set([
  'Home',
  'End',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
]);
const Control = Html.component(RangeState.rangeSpec).make({
  ...RangeState.rangeState,
  parts: (p, m) => ({
    values: p.props.values ?? m.values,
    held: m.active >= 0,
    root: p.part('div', (b) =>
      b.onMount(
        Drag({
          vertical: p.props.vertical,
          detent: p.props.detent,
          disabled: p.props.disabled,
          mark: p.props.haptic
            ? p.props.stops.find((n) => n === (p.props.values ?? m.values)[0])
            : undefined,
        }),
      ),
    ),
    thumb: p.part('span', (b, index: number) =>
      b.on(
        'keydown',
        ({ key, shift }) =>
          keyboardKeys.has(key) ? RangeState.RangeMessage.Key({ index, key, shift }) : undefined,
        { preventDefault: true },
      ),
    ),
  }),
});
export function slider<M>(
  h: Html.H<M>,
  options: SliderOptions<M>,
  detent?: SliderDetentsOptions<M>,
) {
  const props = RangeState.rangeProps(options, detent);
  const info = detent && RangeState.detentDetails(detent);

  return Control(h, {
    key: options.key,
    props,
    onEmit: {
      Changed: ({ values }) => options.onValueChange?.([...values]),
      Committed: ({ values }) => options.onValueCommit?.([...values]),
    },
    view: (p) => {
      const { vertical, reversed } = props;
      const positions = p.values.map((v) => RangeState.percent(v, props.min, props.max));
      // One thumb unless `thumbs` asks for more, as the source draws it: a range slider
      // is `thumbs: 2`. The fill still spans every value.
      const drawn = Math.max(1, Math.min(options.thumbs ?? 1, positions.length));
      const near = positions.length > 1 ? Math.min(...positions) : 0;
      const far = positions.length ? Math.max(...positions) : 0;
      const low = reversed ? 100 - far : near;
      const high = reversed ? near : 100 - far;
      const {
        'aria-label': ariaLabel,
        'aria-valuetext': ariaValueText,
        ...rootAttrs
      } = options.attrs ?? {};
      const track = p
        .root(h.div)
        .class(
          stylex.props(
            range.root,
            vertical && range.vertical,
            !!detent && range.detentRoot,
            !!detent && rangeDetent.root,
            !!detent && props.disabled && rangeDetent.locked,
          ).className,
          options.className,
        )
        .attrs({
          ...rootAttrs,
          'data-orientation': vertical ? 'vertical' : 'horizontal',
          'data-disabled': props.disabled ? '' : undefined,
          dir: options.dir,
        })
        .children(
          h.span.class(stylex.props(range.track, !!detent && range.detentTrack).className).children(
            h.span
              .class(stylex.props(range.fill).className)
              // The source's fill is `h-full` with no width, so a vertical slider shows none.
              .style(
                vertical
                  ? { top: `${low}%`, bottom: `${high}%` }
                  : { left: `${low}%`, right: `${high}%` },
              ),
          ),
          ...positions.slice(0, drawn).map((position, index) => {
            const at = reversed ? 100 - position : position;
            const size = detent ? 18 : 20;
            const offset = size * (0.5 - at / 100) - size / 2;
            const point = `calc(${at}% + ${offset}px)`;
            return p
              .thumb(h.span, index)
              .key(String(index))
              .class(
                stylex.props(
                  range.thumb,
                  !!detent && range.detentThumb,
                  !!detent && rangeDetent.thumb,
                  p.held && !!detent && range.held,
                ).className,
              )
              .attrs({
                role: 'slider',
                'aria-label': RangeState.thumbLabel(ariaLabel, index, positions.length),
                'aria-valuetext': info?.valueText ?? ariaValueText,
                'aria-valuemin': String(props.min),
                'aria-valuemax': String(props.max),
                'aria-valuenow': String(p.values[index]),
                'aria-orientation': vertical ? 'vertical' : 'horizontal',
                'aria-disabled': props.disabled ? 'true' : undefined,
                tabindex: props.disabled ? '-1' : '0',
              })
              .style(
                vertical
                  ? { top: point, left: 'calc(50% - 10px)' }
                  : { left: point, top: detent ? '4px' : 'calc(50% - 10px)' },
              );
          }),
          ...(detent
            ? props.stops.map((value) => {
                const at = RangeState.percent(value, props.min, props.max);
                return h.span
                  .key(`stop-${value}`)
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(range.tick).className)
                  .style({ left: `calc(${at}% + ${9 - (18 * at) / 100 - 1}px)` });
              })
            : []),
          ...(options.name === undefined
            ? []
            : p.values.map((value, index) =>
                h.input
                  .key(`field-${index}`)
                  .attrs({
                    type: 'hidden',
                    name: p.values.length > 1 ? `${options.name}[]` : options.name,
                    form: options.form,
                    value: String(value),
                  })
                  .disabled(props.disabled),
              )),
        );
      return track;
    },
  });
}
