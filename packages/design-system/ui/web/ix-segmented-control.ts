import type { IxSegmentedControlOptions } from '@repo/design-system/ui/ix-segmented-control-options';
import * as IxSegmentedControlState from '@repo/design-system/ui/ix-segmented-control-state';
import { ixSegmentedControl as ixSegmentedControlStyles } from '@repo/design-system/ui/styles/ix-segmented-control';
import { ixNavStepsWeb } from '@repo/design-system/ui/web/internal/ix-nav-steps.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const handledKeys = new Set(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']);

const segmentFocus = Mount.make(
  'IxSegmentedControlFocus',
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { seq } = args;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) {
            return;
          }
          ({ seq } = next);
          const buttons = node.querySelectorAll<HTMLButtonElement>('[data-ix-segment-radio]');
          buttons[next.index]?.focus();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxSegmentedControlView = Html.component(IxSegmentedControlState.ixSegmentedControlSpec).make({
  init: ($) => ({
    internal: IxSegmentedControlState.initialIxSegmentedValue($.props),
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Clicked: ($, { index }) => {
      const result = IxSegmentedControlState.selectIxSegmentedValue($.props, $.model, index);
      if (result === undefined) {
        return $.model;
      }
      const next = $.props.value === undefined ? $.evolve({ internal: result.value }) : $;
      return result.changed
        ? next.emit(
            IxSegmentedControlState.ixSegmentedControlEvents.ValueChanged({ value: result.value }),
          )
        : next;
    },
    PressedKey: ($, { index, key }) => {
      const target = IxSegmentedControlState.nextIxSegmentedIndex($.props.options, index, key);
      if (target === undefined) {
        return $.model;
      }
      const result = IxSegmentedControlState.selectIxSegmentedValue($.props, $.model, target);
      if (result === undefined) {
        return $.model;
      }
      const focused = $.evolve({
        ...($.props.value === undefined ? { internal: result.value } : {}),
        focusSeq: (n) => n + 1,
        focusIndex: target,
      });
      return result.changed
        ? focused.emit(
            IxSegmentedControlState.ixSegmentedControlEvents.ValueChanged({ value: result.value }),
          )
        : focused;
    },
  },
  parts: (p, model) => {
    const index = IxSegmentedControlState.currentIxSegmentedIndex(p.props, model);
    return {
      index,
      track: p.part('div', (element) =>
        element.onMount(segmentFocus({ seq: model.focusSeq, index: model.focusIndex })),
      ),
      button: p.part('button', (button, i: number) =>
        button
          .attr('data-ix-segment-radio', '')
          .on('click', IxSegmentedControlState.ixSegmentedControlMessage.Clicked({ index: i }))
          .on(
            'keydown',
            (event) =>
              handledKeys.has(event.key)
                ? IxSegmentedControlState.ixSegmentedControlMessage.PressedKey({
                    index: i,
                    key: event.key,
                  })
                : undefined,
            { preventDefault: true },
          ),
      ),
    };
  },
});

export function ixSegmentedControl<M>(h: Html.H<M>, options: IxSegmentedControlOptions<M>) {
  const count = Math.max(1, options.options.length);
  const template = `repeat(${count}, minmax(0, 1fr))`;

  return IxSegmentedControlView(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      options: options.options.map((option) => ({
        value: option.value,
        label: option.label,
        ...(option.disabled === undefined ? {} : { disabled: option.disabled }),
      })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
    },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
    },
    view: (parts) =>
      h.div
        .attrs({
          role: 'radiogroup',
          'aria-label': options.label,
        })
        .class(
          stylex.props(ixSegmentedControlStyles.root, ixNavStepsWeb.segmentedRoot).className,
          options.className,
        )
        .children(
          parts
            .track(
              h.div
                .class(
                  stylex.props(ixSegmentedControlStyles.track, ixNavStepsWeb.segmentedTrack)
                    .className,
                )
                .style({ gridTemplateColumns: template }),
            )
            .children(
              h.div
                .attrs({ 'aria-hidden': 'true' })
                .class(
                  stylex.props(ixSegmentedControlStyles.thumb, ixNavStepsWeb.segmentedThumb)
                    .className,
                )
                .style({
                  width: `${100 / count}%`,
                  transform: `translateX(${parts.index * 100}%)`,
                }),
              options.options.map((option, i) => {
                const selected = i === parts.index;
                const disabled = option.disabled === true;
                return parts
                  .button(
                    h.button
                      .key(option.value)
                      .attrs({
                        type: 'button',
                        role: 'radio',
                        'aria-checked': `${selected}`,
                        'aria-disabled': disabled ? 'true' : undefined,
                        tabindex: selected ? '0' : '-1',
                      })
                      .class(
                        stylex.props(
                          ixSegmentedControlStyles.segment,
                          ixNavStepsWeb.segmentedButton,
                          selected && ixSegmentedControlStyles.segmentActive,
                          selected && ixNavStepsWeb.segmentedButtonActive,
                          disabled && ixSegmentedControlStyles.segmentDisabled,
                          disabled && ixNavStepsWeb.segmentedButtonDisabled,
                        ).className,
                      ),
                    i,
                  )
                  .children(option.label);
              }),
            ),
        ),
  });
}
