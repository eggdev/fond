import { textResponse as textResponseStyles } from '@repo/design-system/ui/styles/text-response';
import * as UiTextResponseOptions from '@repo/design-system/ui/text-response-options';
import type { Inline, TextResponseOptions } from '@repo/design-system/ui/text-response-options';
import { button } from '@repo/design-system/ui/web/button';
import { textResponseWeb } from '@repo/design-system/ui/web/internal/text-response.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

function inline<M>(h: Html.H<M>, run: Inline, index: number) {
  const key = String(index);
  if (run.kind === 'code') {
    return h.code
      .key(key)
      .class(cls(textResponseStyles.code, textResponseWeb.code))
      .children(run.text);
  }
  if (run.kind === 'bold') {
    return h.strong.key(key).class(cls(textResponseStyles.bold)).children(run.text);
  }
  if (run.kind === 'italic') {
    return h.em.key(key).class(cls(textResponseStyles.italic)).children(run.text);
  }
  return h.span.key(key).children(run.text);
}

const Control = Html.component(UiTextResponseOptions.textResponseSpec).make({
  init: () => ({ rated: null }),
  update: {
    Retried: ($) => $.emit(UiTextResponseOptions.textResponseEvent.Retry()),
    Rated: ($, { rating }) =>
      $.evolve({ rated: rating }).emit(
        UiTextResponseOptions.textResponseEvent.Feedback({ rating }),
      ),
  },
  view: (h, model) => {
    const { status, label, text, hasRetry, hasFeedback } = h.props;
    const blocks = UiTextResponseOptions.parseBlocks(text);
    const prose = [];
    for (let index = 0; index < blocks.length; index++) {
      const block = blocks[index];
      if (!block) {
        continue;
      }
      if (block.kind === 'paragraph') {
        prose.push(
          h.p
            .key(`p${index}`)
            .class(cls(textResponseStyles.paragraph, textResponseWeb.reset))
            .children(block.inlines.map((run, at) => inline(h, run, at))),
        );
        continue;
      }
      const items = [];
      const start = index;
      let item = blocks[index];
      while (item?.kind === 'item') {
        items.push(
          h.li.key(String(index)).children(item.inlines.map((run, at) => inline(h, run, at))),
        );
        item = blocks[++index];
      }
      index--;
      prose.push(
        h.ul
          .key(`list${start}`)
          .class(cls(textResponseStyles.paragraph, textResponseWeb.list))
          .children(items),
      );
    }
    return h.div
      .class(cls(textResponseStyles.root))
      .attr('data-status', status)
      .attr('aria-busy', status === 'streaming' ? 'true' : undefined)
      .children(
        h.p.class(cls(textResponseStyles.label, textResponseWeb.reset)).children(label),
        status === 'refused'
          ? h.div
              .key('refused')
              .class(cls(textResponseStyles.notice))
              .children(
                h.p
                  .class(cls(textResponseStyles.noticeText, textResponseWeb.reset))
                  .children(UiTextResponseOptions.refusalLine(h.props)),
                h.props.refusalAlternative &&
                  h.p
                    .key('hint')
                    .class(cls(textResponseStyles.hint, textResponseWeb.reset))
                    .children(h.props.refusalAlternative),
              )
          : h.div.key('prose').class(cls(textResponseStyles.prose)).children(prose),
        status === 'stopped' &&
          h.p
            .key('stopped')
            .class(
              cls(textResponseStyles.notice, textResponseStyles.noticeText, textResponseWeb.reset),
            )
            .attr('role', 'status')
            .children(UiTextResponseOptions.stoppedLine),
        status === 'failed' &&
          h.div
            .key('failed')
            .class(cls(textResponseStyles.notice, textResponseStyles.failed))
            .attr('role', 'alert')
            .children(
              h.p
                .class(cls(textResponseStyles.noticeText, textResponseWeb.reset))
                .children(UiTextResponseOptions.failedLine),
              hasRetry &&
                h.div
                  .key('retry')
                  .class(cls(textResponseStyles.actions))
                  .children(
                    button(h, {
                      variant: 'outline',
                      size: 'sm',
                      label: 'Try again',
                      onPress: UiTextResponseOptions.textResponseMessage.Retried(),
                    }),
                  ),
            ),
        status === 'complete' &&
          hasFeedback &&
          h.div
            .key('feedback')
            .class(cls(textResponseStyles.actions))
            .attr('role', 'group')
            .attr('aria-label', 'Rate this answer')
            .children(
              model.rated
                ? h.p
                    .key('thanks')
                    .class(cls(textResponseStyles.hint, textResponseWeb.reset))
                    .attr('role', 'status')
                    .children(UiTextResponseOptions.thanksLine)
                : [
                    button(h, {
                      variant: 'outline',
                      size: 'sm',
                      label: 'Helpful',
                      onPress: UiTextResponseOptions.textResponseMessage.Rated({
                        rating: 'helpful',
                      }),
                    }).key('helpful'),
                    button(h, {
                      variant: 'outline',
                      size: 'sm',
                      label: 'Not helpful',
                      onPress: UiTextResponseOptions.textResponseMessage.Rated({
                        rating: 'not-helpful',
                      }),
                    }).key('not-helpful'),
                  ],
            ),
      );
  },
});

/**
 * An answer with its state: an "AI-generated" label, markdown prose, and a notice for a stopped,
 * failed or refused answer. A complete answer shows rating buttons when `onFeedback` is set.
 */
export const textResponse = <M>(h: Html.H<M>, options: TextResponseOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: UiTextResponseOptions.textResponseProps(options),
    onEmit: UiTextResponseOptions.textResponseEmit(options),
  });
