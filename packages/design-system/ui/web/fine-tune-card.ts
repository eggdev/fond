import * as UiFineTuneCardOptions from '@repo/design-system/ui/fine-tune-card-options';
import type {
  FineTuneCardOptions,
  FineTuneFieldName,
  FineTuneLayout,
} from '@repo/design-system/ui/fine-tune-card-options';
import * as FineTuneCardState from '@repo/design-system/ui/fine-tune-card-state';
import { fineTuneCard as s } from '@repo/design-system/ui/styles/fine-tune-card';
import { fineTuneCardWeb as web } from '@repo/design-system/ui/web/internal/fine-tune-card.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const layoutLabels: globalThis.Record<FineTuneLayout, string> = {
  row: 'Row',
  col: 'Col',
  grid: 'Grid',
};

const scrubDirections: Readonly<globalThis.Record<string, number>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
};

const scrubKey =
  (field: FineTuneFieldName) =>
  ({ key, shiftKey }: { key: string; shiftKey?: boolean | undefined }) => {
    const direction = scrubDirections[key];
    return direction === undefined
      ? undefined
      : FineTuneCardState.FineTuneMessage.Nudged({ field, delta: direction * (shiftKey ? 10 : 1) });
  };

const Control = Html.component(FineTuneCardState.fineTuneCardSpec).make({
  ...FineTuneCardState.fineTuneCardState,
  view: (h, model) => {
    const { target, typeOptions, className } = h.props;
    const { layout, width, height, radius, opacity, menuOpen, typeValue, applied } = model;
    const edited = FineTuneCardState.isFineTuneEdited(model);
    let statusText = 'Adjust';
    if (applied) {
      statusText = 'Applied';
    } else if (edited) {
      statusText = 'Edited';
    }
    const field = (name: FineTuneFieldName, value: number) => {
      const spec = UiFineTuneCardOptions.fineTuneFields[name];
      const active = value !== spec.start;
      return h.label
        .key(name)
        .class(css(s.field, active && s.fieldActive))
        .children(
          h.span
            .attr('role', 'slider')
            .attr('aria-label', spec.label)
            .attr('aria-valuenow', String(value))
            .attr('aria-valuemin', String(spec.min))
            .attr('aria-valuemax', String(spec.max))
            .attr('tabindex', '0')
            .class(css(s.scrubLabel, web.scrub))
            .on('keydown', scrubKey(name))
            .children(spec.label),
          h.input
            .attr('inputmode', 'numeric')
            .attr('aria-label', `${spec.label} value`)
            .value(String(value))
            .class(css(s.fieldInput))
            .on('input', ({ value: raw }) =>
              FineTuneCardState.FineTuneMessage.Typed({ field: name, raw }),
            ),
          spec.suffix !== '' && h.span.class(css(s.suffix)).children(spec.suffix),
        );
    };
    return h.div.class(css(s.root), className).children(
      h.div.class(css(s.header)).children(
        h.span.class(css(s.target)).children(target),
        h.span
          .attr('role', 'status')
          .class(css(s.status))
          .children(
            h.span
              .class(css(edited || applied ? s.statusEdited : s.statusAdjust))
              .children(statusText),
          ),
      ),
      h.div.class(css(s.section)).children(
        h.span.class(css(s.sectionTitle)).children('Layout'),
        h.div
          .attr('role', 'tablist')
          .attr('aria-label', 'Layout')
          .class(css(s.tabs))
          .children(
            UiFineTuneCardOptions.fineTuneLayouts.map((value) => {
              const active = layout === value;
              return h.button
                .key(value)
                .attr('type', 'button')
                .attr('role', 'tab')
                .attr('aria-selected', active ? 'true' : 'false')
                .attr('aria-label', `${value} layout`)
                .class(css(s.tab, active && s.tabActive))
                .on('click', FineTuneCardState.FineTuneMessage.LayoutChanged({ value }))
                .children(layoutLabels[value]);
            }),
          ),
        h.div.class(css(s.gridRow)).children(field('width', width), field('height', height)),
        h.div.class(css(s.gridRow)).children(field('radius', radius), field('opacity', opacity)),
      ),
      h.div.class(css(s.typeRow)).children(
        h.span.class(css(s.typeLabel)).children('Type'),
        h.button
          .attr('type', 'button')
          .attr('aria-expanded', menuOpen ? 'true' : 'false')
          .attr('aria-label', `Type: ${typeValue}`)
          .class(css(s.typeTrigger, menuOpen && s.typeTriggerOpen))
          .on('click', FineTuneCardState.FineTuneMessage.MenuToggled())
          .children(
            h.span
              .class(
                css(typeValue === UiFineTuneCardOptions.defaultFineTuneType && s.typePlaceholder),
              )
              .children(typeValue),
            h.span.attr('aria-hidden', 'true').children(menuOpen ? '\u25B4' : '\u25BE'),
          ),
      ),
      menuOpen &&
        h.div
          .key('menu')
          .attr('role', 'group')
          .attr('aria-label', 'Type options')
          .class(css(s.menu))
          .children(
            typeOptions.map((item) =>
              h.button
                .key(item)
                .attr('type', 'button')
                .class(css(s.menuItem, item === typeValue && s.menuItemActive))
                .on('click', FineTuneCardState.FineTuneMessage.TypePicked({ item }))
                .children(item),
            ),
          ),
      h.div.class(css(s.footer)).children(
        h.button
          .attr('type', 'button')
          .disabled(!edited && !applied)
          .class(css(s.action, !edited && !applied && s.disabled))
          .on('click', FineTuneCardState.FineTuneMessage.ResetPressed())
          .children('Reset'),
        h.button
          .attr('type', 'button')
          .class(css(s.action, applied ? s.applied : s.primary))
          .on('click', FineTuneCardState.FineTuneMessage.ApplyPressed())
          .children(applied ? 'Applied' : 'Apply'),
      ),
    );
  },
});

/**
 * Compact interactive inspector where the user or agent fine-tunes layout,
 * numeric dimensions, and type, then resets or applies the parameters.
 */
export function fineTuneCard<M>(h: Html.H<M>, options: FineTuneCardOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      target: options.target ?? UiFineTuneCardOptions.defaultFineTuneTarget,
      typeOptions: options.typeOptions ?? UiFineTuneCardOptions.defaultFineTuneTypeOptions,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Applied: (values) => options.onApply?.(values),
      Reset: () => options.onReset?.(),
    },
  });
}
