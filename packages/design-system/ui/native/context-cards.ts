import * as Native from '@effect/ui-native/Native';
import type {
  ContextCardOptions,
  ContextCardsOptions,
} from '@repo/design-system/ui/context-cards-options';
import type { BadgeTone } from '@repo/design-system/ui/context-cards-state';
import * as ContextCardsState from '@repo/design-system/ui/context-cards-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { contextCards as contextCardsStyles } from '@repo/design-system/ui/native/styles/context-cards';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUpRight, TextAlignStart } from 'lucide';

const Control = Native.component({
  ...ContextCardsState.contextCardsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ContextCardsState.contextCardsState,
  view: (h, model) => {
    const view = ContextCardsState.contextCardsView(model, h.props);
    const s = contextCardsStyles(h.reads.theme);
    const badgeTone: globalThis.Record<BadgeTone, object> = {
      error: s.badgeError.view,
      success: s.badgeSuccess.view,
      accent: s.badgeAccent.view,
    };
    const root = h.view.style(s.root.view);
    const withClass = h.props.className ? root.prop('className', h.props.className) : root;
    return withClass.children(
      h.view
        .style(s.header.view)
        .children(
          h.text.style(s.heading.text).children(view.label),
          h.view
            .style(s.count.view)
            .children(h.text.style(s.count.text).children(String(view.count))),
        ),
      view.chunks.map(({ chunk, tone }) =>
        h.view
          .key(chunk.title)
          .style(s.card.view)
          .children(
            h.view.style(s.cardHead.view).children(
              h.view.style(s.titleGroup.view).children(
                h.view.style(s.titleIcon.view).children(
                  icon(h, {
                    icon: TextAlignStart,
                    size: 11,
                    strokeWidth: 2.5,
                    color: h.reads.theme.fgMuted,
                  }),
                ),
                h.text.style(s.title.text).prop('numberOfLines', 1).children(chunk.title),
              ),
              h.text.style(s.chars.text).children(chunk.chars),
            ),
            h.text.style(s.body.text).children(chunk.body),
            h.view.style(s.chipRow.view).children(
              h.view
                .prop('accessible', true)
                .prop('accessibilityLabel', ContextCardsState.sourceLabel(chunk))
                .style({
                  ...s.chip.view,
                  ...(view.chipsShown ? s.chipVisible.view : s.chipHidden.view),
                })
                .children(
                  h.view
                    .style({ ...s.badge.view, ...badgeTone[tone] })
                    .children(h.text.style(s.badgeText.text).children(chunk.badge)),
                  h.text.style(s.chipLabel.text).children(chunk.source),
                  icon(h, {
                    icon: ArrowUpRight,
                    size: 10,
                    strokeWidth: 2.5,
                    color: h.reads.theme.secondaryFg,
                  }),
                ),
            ),
          ),
      ),
    );
  },
});

/** Retrieved knowledge chunks with their source chips. */
export function contextCards<M>(h: ThemedH<M>, options: ContextCardsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ContextCardsState.contextCardsProps(options),
  });
}

/** A single standalone context chunk card. */
export function contextCard<M>(h: ThemedH<M>, options: ContextCardOptions) {
  const { title, chars, source, body, className } = options;
  const s = contextCardsStyles(h.reads.theme);
  const root = h.view.style(s.card.view);
  const withClass = className ? root.prop('className', className) : root;
  return withClass.children(
    h.view
      .style(s.cardHead.view)
      .children(
        h.view
          .style(s.titleGroup.view)
          .children(h.text.style(s.title.text).prop('numberOfLines', 1).children(title)),
        chars !== undefined &&
          h.text.style(s.chars.text).children(ContextCardsState.charsLabel(chars)),
      ),
    !(body === undefined || body === '') && h.text.style(s.body.text).children(body),
    source !== undefined &&
      h.view.style(s.chipRow.view).children(
        h.view
          .prop('accessible', true)
          .prop('accessibilityLabel', `Source: ${source.name}, ${source.kind}`)
          .style(s.chip.view)
          .children(
            h.view
              .style({ ...s.badge.view, ...s.badgeAccent.view })
              .children(h.text.style(s.badgeText.text).children(source.kind)),
            h.text.style(s.chipLabel.text).children(source.name),
          ),
      ),
  );
}
