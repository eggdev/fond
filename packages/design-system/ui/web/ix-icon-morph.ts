import type { IxIconMorphOptions } from '@repo/design-system/ui/ix-icon-morph-options';
import * as IxIconMorphState from '@repo/design-system/ui/ix-icon-morph-state';
import { ixIconMorph as ixIconMorphStyles } from '@repo/design-system/ui/styles/ix-icon-morph';
import { ixTextWeb } from '@repo/design-system/ui/web/internal/ix-text.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

function labelSlotMotion(slot: number, current: number) {
  if (slot === current) {
    return ixTextWeb.labelShown;
  }
  return slot < current ? ixTextWeb.labelAbove : ixTextWeb.labelBelow;
}

const IxIconMorphControl = Html.component(IxIconMorphState.ixIconMorphSpec).make({
  init: ($) => ({
    internal: IxIconMorphState.toIconMorphIndex($.props.defaultActive ?? 0),
  }),
  update: {
    ClickedToggle: ($) => {
      if ($.props.disabled) {
        return $.model;
      }
      const { source } = IxIconMorphState.resolveIconMorph($.props);
      const count = source.length;
      if (count === 0) {
        return $.model;
      }
      const raw =
        $.props.active === undefined
          ? $.model.internal
          : IxIconMorphState.toIconMorphIndex($.props.active);
      const wrapped = IxIconMorphState.nextIconMorphIndex(raw, count);
      return $.props.active === undefined
        ? $.evolve({ internal: wrapped }).emit(
            IxIconMorphState.ixIconMorphEvents.ActiveChanged({ index: wrapped }),
          )
        : $.emit(IxIconMorphState.ixIconMorphEvents.ActiveChanged({ index: wrapped }));
    },
  },
  view: (h, model) => {
    const { props } = h;
    const { source, names, mode } = IxIconMorphState.resolveIconMorph(props);
    const count = source.length;
    const raw =
      props.active === undefined ? model.internal : IxIconMorphState.toIconMorphIndex(props.active);
    const index = IxIconMorphState.clampIconMorphIndex(raw, count);
    const frames = IxIconMorphState.normalizeIconMorph(source);
    const slots = frames[index] ?? [];
    const rotate = source[index]?.rotate ?? 0;
    const label = names[index] ?? '';
    const stroked = mode === 'stroke';
    const isActive = index === 1;

    return h.button
      .attrs({
        type: 'button',
        'aria-label': label,
        'aria-pressed': props.semantics === 'pressed' ? `${isActive}` : undefined,
        'aria-expanded': props.semantics === 'expanded' ? `${isActive}` : undefined,
        disabled: props.disabled ? '' : undefined,
        'data-state': isActive ? 'active' : 'inactive',
      })
      .class(
        stylex.props(
          ixIconMorphStyles.button,
          props.showLabel ? ixIconMorphStyles.withLabel : ixIconMorphStyles.iconOnly,
          ixTextWeb.interactive,
          props.disabled && ixIconMorphStyles.disabled,
          props.disabled && ixTextWeb.disabled,
        ).className,
        props.className,
      )
      .on('click', IxIconMorphState.ixIconMorphMessage.ClickedToggle())
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixIconMorphStyles.iconFrame, ixTextWeb.iconSpin).className)
          .style({
            width: `${props.size}px`,
            height: `${props.size}px`,
            transform: `rotate(${rotate}deg)`,
          })
          .children(
            h.svg
              .attrs({
                viewBox: '0 0 24 24',
                width: String(props.size),
                height: String(props.size),
                fill: stroked ? 'none' : 'currentColor',
                stroke: stroked ? 'currentColor' : 'none',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'stroke-width': stroked ? String(props.strokeWidth) : undefined,
              })
              .class(stylex.props(ixTextWeb.iconSvg).className)
              .children(
                slots.map((slot) =>
                  h.path
                    .key(String(slot.key))
                    .attrs({ d: slot.d, opacity: slot.visible ? '1' : '0' })
                    .class(stylex.props(ixTextWeb.iconPath).className),
                ),
              ),
          ),
        props.showLabel &&
          h.span
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixTextWeb.labelStack).className)
            .children(
              names.map((text, i) => {
                const slotMotion = labelSlotMotion(i, index);
                return h.span
                  .key(String(i))
                  .class(
                    stylex.props(ixIconMorphStyles.label, ixTextWeb.labelSlot, slotMotion)
                      .className,
                  )
                  .children(text);
              }),
            ),
      );
  },
});

/** A toggle button whose icon morphs between SVG glyph states. */
export function ixIconMorph<M>(h: Html.H<M>, options: IxIconMorphOptions<M>) {
  return IxIconMorphControl(h, {
    key: options.key,
    props: {
      ...(options.preset === undefined ? {} : { preset: options.preset }),
      ...(options.glyphs === undefined ? {} : { glyphs: options.glyphs }),
      ...(options.mode === undefined ? {} : { mode: options.mode }),
      ...(options.labels === undefined ? {} : { labels: options.labels }),
      ...(options.active === undefined ? {} : { active: options.active }),
      ...(options.defaultActive === undefined ? {} : { defaultActive: options.defaultActive }),
      size: options.size ?? 20,
      strokeWidth: options.strokeWidth ?? 1.75,
      showLabel: options.showLabel ?? false,
      semantics: options.semantics ?? 'pressed',
      disabled: options.disabled ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      ActiveChanged: ({ index }) => options.onActiveChange?.(index),
    },
  });
}
