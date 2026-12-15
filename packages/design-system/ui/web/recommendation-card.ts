import * as UiRecommendationCardOptions from '@repo/design-system/ui/recommendation-card-options';
import type { RecommendationCardOptions } from '@repo/design-system/ui/recommendation-card-options';
import * as RecommendationCardState from '@repo/design-system/ui/recommendation-card-state';
import { recommendationCard as s } from '@repo/design-system/ui/styles/recommendation-card';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';
const tones = { high: s.barHigh, mid: s.barMid, none: s.barNone } as const;

const meter = <M>(h: Html.H<M>, signal: number, name: string) =>
  h.span
    .attr('role', 'img')
    .attr('aria-label', name)
    .class(css(s.meter))
    .children(
      [0, 1, 2].map((bar) =>
        h.span
          .key(String(bar))
          .class(css(s.bar, bar < signal && tones[RecommendationCardState.signalTone(signal)])),
      ),
    );

const Control = Html.component(RecommendationCardState.recommendationCardSpec).make({
  ...RecommendationCardState.recommendationCardState,
  view: (h, model) => {
    const { question, options, className } = h.props;
    const { selected, open, accepted, dismissed } = model;
    const active = options[selected];
    if (active === undefined) {
      return h.div;
    }
    const others = options.flatMap((option, index) =>
      index === selected ? [] : [{ option, index }],
    );
    return h.div.class(css(s.root), className).children(
      h.div.class(css(s.body)).children(
        h.span.class(css(s.question)).children(question),
        h.p
          .key(active.key)
          .class(css(s.prose))
          .children(
            active.body.map((part, i) =>
              typeof part === 'string'
                ? part
                : h.code.key(String(i)).class(css(s.chip)).children(part.code),
            ),
          ),
      ),
      open &&
        h.div
          .key('alternatives')
          .attr('role', 'group')
          .attr('aria-label', 'Other options')
          .class(css(s.drawer))
          .children(
            h.span.class(css(s.drawerTitle)).children('Other options'),
            others.map(({ option, index }) =>
              h.button
                .key(option.key)
                .attr('type', 'button')
                .attr('aria-label', `${option.short}, ${option.label}`)
                .class(css(s.alt))
                .on('click', RecommendationCardState.RecommendationMessage.Picked({ index }))
                .children(
                  meter(
                    h,
                    option.signal,
                    RecommendationCardState.signalText(option.signal, option.label),
                  ),
                  h.span.class(css(s.altShort)).children(option.short),
                  h.span.class(css(s.altLabel)).children(option.label),
                ),
            ),
          ),
      h.div.class(css(s.footer)).children(
        h.span
          .class(css(s.status))
          .children(
            meter(
              h,
              active.signal,
              RecommendationCardState.signalText(active.signal, active.label),
            ),
            h.span.class(css(s.statusText)).children(active.label),
          ),
        h.span.class(css(s.actions)).children(
          h.button
            .attr('type', 'button')
            .attr('aria-expanded', open ? 'true' : 'false')
            .class(css(s.action, open && s.actionOpen))
            .on('click', RecommendationCardState.RecommendationMessage.Toggled())
            .children('Alternatives'),
          h.button
            .attr('type', 'button')
            .class(css(s.action, dismissed && s.dismissed))
            .on(
              'click',
              RecommendationCardState.RecommendationMessage.Dismissed({ index: selected }),
            )
            .children(dismissed ? 'Dismissed' : 'Dismiss'),
          h.button
            .attr('type', 'button')
            .attr('aria-live', 'polite')
            .class(css(s.action, accepted ? s.done : s.primary))
            .on(
              'click',
              RecommendationCardState.RecommendationMessage.Accepted({ index: selected }),
            )
            .children(accepted ? 'Accepted' : active.cta),
        ),
      ),
    );
  },
});

/**
 * An agent suggestion with a confidence meter. "Alternatives" opens the other
 * options and picking one promotes it; the primary action accepts and
 * "Dismiss" turns the suggestion down.
 */
export function recommendationCard<M>(h: Html.H<M>, options: RecommendationCardOptions<M> = {}) {
  const list = options.options ?? UiRecommendationCardOptions.defaultRecommendationOptions;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      question: options.question ?? UiRecommendationCardOptions.defaultRecommendationQuestion,
      options: list,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Accept: ({ index }) => {
        const option = list[index];
        return option === undefined ? undefined : options.onAccept?.(option);
      },
      Dismiss: ({ index }) => {
        const option = list[index];
        return option === undefined ? undefined : options.onDismiss?.(option);
      },
    },
  });
}
