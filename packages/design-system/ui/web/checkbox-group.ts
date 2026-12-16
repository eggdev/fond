import * as CheckboxGroup from '@repo/design-system/ui/checkbox-group';
import type { CheckboxGroupOptions } from '@repo/design-system/ui/choice-options';
import { checks } from '@repo/design-system/ui/styles/checkbox';
import { groupCaption } from '@repo/design-system/ui/web/internal/group-caption';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function checkboxGroup<M, R = never>(h: Html.H<M>, options: CheckboxGroupOptions<M, R>) {
  const horizontal = options.orientation === 'horizontal';
  const caption = groupCaption(h, options.key, options, options.className);
  const group = h.div
    .key(options.key)
    .attrs({ role: 'group', ...caption.attrs, ...options.attrs })
    .class(
      stylex.props(checks.group, horizontal && checks.horizontal).className,
      caption.drawn ? undefined : options.className,
    )
    .children(
      options.options.map((option, i) => {
        const selected = options.value.includes(option.value);
        const description = CheckboxGroup.checkboxContent(option.description);
        const inputId = h.id(`${options.key}-${option.value}`);
        return h.label
          .key(option.value)
          .attr('for', inputId)
          .class(
            stylex.props(
              checks.option,
              i > 0 && (horizontal ? checks.dividerLeft : checks.dividerTop),
              option.disabled && checks.disabled,
            ).className,
          )
          .children(
            selected &&
              h.span.attr('aria-hidden', 'true').class(stylex.props(checks.fill).className),
            h.span
              .attr('aria-hidden', 'true')
              .class(
                stylex.props(checks.lifted, checks.square, selected && checks.squareOn).className,
              )
              .children(
                selected &&
                  h.svg
                    .attrs({
                      width: '10',
                      height: '10',
                      viewBox: '0 0 12 12',
                      fill: 'none',
                      stroke: 'currentColor',
                      'stroke-width': '2',
                      'stroke-linecap': 'round',
                      'stroke-linejoin': 'round',
                    })
                    .children(h.path.attr('d', 'M2.5 6.5 L5 9 L9.5 3.5')),
              ),
            h.input
              .attrs({
                id: inputId,
                type: 'checkbox',
                name: options.name,
                value: option.value,
                'aria-labelledby': `${inputId}-label`,
                'aria-describedby': description.length ? `${inputId}-description` : undefined,
              })
              .class(stylex.props(checks.input).className)
              .checked(selected)
              .disabled(option.disabled === true)
              .on('change', () => CheckboxGroup.checkboxSelection(options, option)),
            h.span.class(stylex.props(checks.lifted, checks.copy).className).children(
              h.span
                .id(`${inputId}-label`)
                .class(stylex.props(checks.label, option.disabled && checks.disabledText).className)
                .children(CheckboxGroup.checkboxContent(option.label)),
              Boolean(description.length) &&
                h.span
                  .id(`${inputId}-description`)
                  .class(
                    stylex.props(checks.description, option.disabled && checks.disabledText)
                      .className,
                  )
                  .children(description),
            ),
          );
      }),
    );
  return caption.wrap(group);
}
