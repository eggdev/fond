import type {
  CitationRef,
  InlineCitationsOptions,
} from '@repo/design-system/ui/inline-citations-options';
import * as InlineCitationsState from '@repo/design-system/ui/inline-citations-state';
import { inlineCitations as inlineCitationsStyles } from '@repo/design-system/ui/styles/inline-citations';
import { button } from '@repo/design-system/ui/web/button';
import { inlineCitationsWeb } from '@repo/design-system/ui/web/internal/inline-citations.stylex';
import * as Item from '@repo/design-system/ui/web/item';
import { popover } from '@repo/design-system/ui/web/popover';
import * as WebTooltip from '@repo/design-system/ui/web/tooltip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const source = <M>(h: Html.H<M>, ref: CitationRef) =>
  h.a.attr('href', ref.url).attr('target', '_blank').attr('rel', 'noreferrer');

const badge = <M>(h: Html.H<M>, n: number, missing = false) =>
  h.span
    .class(
      cls(
        inlineCitationsStyles.badge,
        inlineCitationsWeb.badge,
        missing && inlineCitationsStyles.missing,
        missing && inlineCitationsWeb.plain,
      ),
    )
    .children(h.span.class(cls(inlineCitationsStyles.badgeText)).children(String(n)));

function card<M>(h: Html.H<M>, ref: CitationRef, options: InlineCitationsOptions<M>) {
  return h.div.class(cls(inlineCitationsStyles.card)).children(
    h.span.class(cls(inlineCitationsStyles.cardTitle)).children(ref.label),
    h.span.class(cls(inlineCitationsStyles.cardHost)).children(ref.host),
    ref.excerpt !== undefined &&
      h.span.class(cls(inlineCitationsStyles.cardExcerpt)).children(ref.excerpt),
    h.span.class(cls(inlineCitationsStyles.cardAction)).children(
      button(h, {
        element: source(h, ref),
        variant: 'outline',
        size: 'sm',
        label: 'Open source',
        onPress: options.onOpen?.(ref),
      }),
    ),
  );
}

/** A badge that opens the source card on a click, a press of Enter or Space, and shows the title on hover. */
function cite<M>(h: Html.H<M>, ref: CitationRef, key: string, options: InlineCitationsOptions<M>) {
  return popover(h, {
    key,
    side: 'top',
    sideOffset: 6,
    view: (p) =>
      WebTooltip.tooltip(h, {
        side: 'top',
        sideOffset: 6,
        view: (tip) =>
          h.span.children(
            p
              .trigger(tip.trigger(h.button.attr('type', 'button')))
              .class(
                cls(
                  inlineCitationsStyles.badge,
                  inlineCitationsWeb.badge,
                  inlineCitationsWeb.interactive,
                ),
              )
              .attr('aria-label', InlineCitationsState.citationBadgeLabel(ref))
              .children(h.span.class(cls(inlineCitationsStyles.badgeText)).children(String(ref.n))),
            tip.open &&
              !p.open &&
              tip
                .content()
                .children([ref.label, ref.host, ref.excerpt].filter(Boolean).join(' · ')),
            p.content({ width: 288 })?.children(card(h, ref, options)),
          ),
      }),
  });
}

/**
 * Text whose `[n]` markers become numbered badges. A badge opens a card with the source, and the
 * references are listed below as links.
 */
export const inlineCitations = <M>(h: Html.H<M>, options: InlineCitationsOptions<M> = {}) => {
  const refs = options.refs ?? InlineCitationsState.defaultCitationRefs;
  const parts = InlineCitationsState.citationParts(
    options.text ?? InlineCitationsState.defaultCitationText,
    refs,
  );
  const root = options.key === undefined ? h.div : h.div.key(options.key);
  return root.class(cls(inlineCitationsStyles.root)).children(
    WebTooltip.tooltipProvider(h, {
      view: () =>
        h.p.class(cls(inlineCitationsStyles.prose, inlineCitationsWeb.paragraph)).children(
          parts.map((part, index) => {
            const key = `part-${index}`;
            if (part.kind === 'text') {
              return h.span.key(key).children(part.text);
            }
            return part.ref === undefined
              ? badge(h, part.n, true).key(key)
              : cite(h, part.ref, key, options);
          }),
        ),
    }),
    h.div.class(cls(inlineCitationsStyles.footer)).children(
      Item.itemList(h).children(
        refs.map((ref) =>
          Item.item(h, {
            title: ref.label,
            subtitle: ref.host,
            leading: badge(h, ref.n),
            element: source(h, ref),
            onPress: options.onOpen?.(ref),
          }).key(`ref-${ref.n}`),
        ),
      ),
    ),
  );
};
