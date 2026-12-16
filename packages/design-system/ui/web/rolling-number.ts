import type { RollingNumberOptions } from '@repo/design-system/ui/rolling-number-options';
import { rollingNumberWeb } from '@repo/design-system/ui/web/internal/rolling-number.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const css = (...styles: ReadonlyArray<stylex.StyleXStyles>) => stylex.props(...styles).className;

/**
 * A number whose digits roll to their new value. Each digit is a 0-9 column
 * that slides when the digit changes, keyed from the right so `$1,505.09`
 * becoming `$1,382.40` moves every column. Screen readers get the plain text.
 */
export function rollingNumber<M>(h: Html.H<M>, options: RollingNumberOptions) {
  const chars = [...options.text];
  return h.span
    .key(options.key)
    .class(css(rollingNumberWeb.root), options.className)
    .children(
      h.span
        .key(`${options.key}-text`)
        .class(stylex.props(a11y.hidden).className)
        .children(options.text),
      h.span
        .key(`${options.key}-visual`)
        .attr('aria-hidden', 'true')
        .class(css(rollingNumberWeb.visual))
        .children(
          chars.map((ch, index) => {
            const fromRight = chars.length - 1 - index;
            const digit = /^\d$/u.test(ch) ? Number(ch) : -1;
            if (digit === -1) {
              return h.span
                .key(`${options.key}-c${fromRight}`)
                .class(css(rollingNumberWeb.char))
                .children(ch);
            }
            return h.span
              .key(`${options.key}-d${fromRight}`)
              .class(css(rollingNumberWeb.digit))
              .children(
                h.span.key('sizer').class(css(rollingNumberWeb.sizer)).children('0'),
                h.span
                  .key('column')
                  .class(css(rollingNumberWeb.column))
                  .style({ transform: `translateY(-${digit * 10}%)` })
                  .children(DIGITS.map((d) => h.span.key(d).children(d))),
              );
          }),
        ),
    );
}
