import type {
  ContextCardOptions,
  ContextCardsOptions,
} from '@repo/design-system/ui/context-cards-options';
import type { BadgeTone } from '@repo/design-system/ui/context-cards-state';
import * as ContextCardsState from '@repo/design-system/ui/context-cards-state';
import { contextCards as s } from '@repo/design-system/ui/styles/context-cards';
import { icon } from '@repo/design-system/ui/web/icon';
import { contextCardsWeb as w } from '@repo/design-system/ui/web/internal/context-cards.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUpRight, TextAlignStart } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const badgeTone: globalThis.Record<BadgeTone, typeof s.badgeAccent> = {
  error: s.badgeError,
  success: s.badgeSuccess,
  accent: s.badgeAccent,
};

const Control = Html.component(ContextCardsState.contextCardsSpec).make({
  ...ContextCardsState.contextCardsState,
  view: (h, model) => {
    const view = ContextCardsState.contextCardsView(model, h.props);
    return h.div.class(css(s.root), h.props.className).children(
      h.div
        .class(css(s.header, w.headerEnter))
        .children(
          h.span.class(css(s.heading)).children(view.label),
          h.span.class(css(s.count, w.tabular)).children(String(view.count)),
        ),
      view.chunks.map(({ chunk, tone, delay }, index) =>
        h.div
          .key(chunk.title)
          .class(css(s.card, w.cardEnter))
          .style({ animationDelay: `${index * 100}ms` })
          .children(
            h.div
              .class(css(s.cardHead))
              .children(
                h.span
                  .class(css(s.titleGroup))
                  .children(
                    h.span
                      .class(css(s.titleIcon))
                      .children(icon(h, { icon: TextAlignStart, size: 11, strokeWidth: 2.5 })),
                    h.span.class(css(s.title, w.ellipsis)).children(chunk.title),
                  ),
                h.span.class(css(s.chars, w.tabular)).children(chunk.chars),
              ),
            h.p.class(css(s.body, w.bodyReset)).children(chunk.body),
            h.div.class(css(s.chipRow)).children(
              h.span
                .attr('aria-label', ContextCardsState.sourceLabel(chunk))
                .class(
                  css(
                    s.chip,
                    w.chipMotion,
                    view.chipsShown ? s.chipVisible : s.chipHidden,
                    view.chipsShown ? w.chipVisibleScale : w.chipHiddenScale,
                  ),
                )
                .style({ transitionDelay: `${delay}ms` })
                .children(
                  h.span
                    .class(css(s.badge, badgeTone[tone]))
                    .children(h.span.class(css(s.badgeText)).children(chunk.badge)),
                  h.span.class(css(s.chipLabel)).children(chunk.source),
                  icon(h, { icon: ArrowUpRight, size: 10, strokeWidth: 2.5 }),
                ),
            ),
          ),
      ),
    );
  },
});

/** Retrieved knowledge chunks with their source chips. */
export function contextCards<M>(h: Html.H<M>, options: ContextCardsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ContextCardsState.contextCardsProps(options),
  });
}

/** A single standalone context chunk card. */
export function contextCard<M>(h: Html.H<M>, options: ContextCardOptions) {
  const { title, chars, source, body, className } = options;
  return h.div.class(css(s.card), className).children(
    h.div
      .class(css(s.cardHead))
      .children(
        h.span
          .class(css(s.titleGroup))
          .children(h.span.class(css(s.title, w.ellipsis)).children(title)),
        chars !== undefined &&
          h.span.class(css(s.chars, w.tabular)).children(ContextCardsState.charsLabel(chars)),
      ),
    !(body === undefined || body === '') && h.p.class(css(s.body, w.bodyReset)).children(body),
    source !== undefined &&
      h.div.class(css(s.chipRow)).children(
        h.span
          .attr('aria-label', `Source: ${source.name}, ${source.kind}`)
          .class(css(s.chip))
          .children(
            h.span
              .class(css(s.badge, s.badgeAccent))
              .children(h.span.class(css(s.badgeText)).children(source.kind)),
            h.span.class(css(s.chipLabel)).children(source.name),
          ),
      ),
  );
}
