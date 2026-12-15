import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { textResponse as textResponseStyles } from '@repo/design-system/ui/native/styles/text-response';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiTextResponseOptions from '@repo/design-system/ui/text-response-options';
import type { Inline, TextResponseOptions } from '@repo/design-system/ui/text-response-options';

type Styles = ReturnType<typeof textResponseStyles>;

function inline<M>(h: ThemedH<M>, s: Styles, run: Inline, index: number) {
  const style = {
    text: {},
    code: { ...s.code.view, ...s.code.text },
    bold: s.bold.text,
    italic: s.italic.text,
  }[run.kind];
  return h.text.key(String(index)).style(style).children(run.text);
}

const Control = Native.component({
  ...UiTextResponseOptions.textResponseSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ rated: null }),
  update: {
    Retried: ($) => $.emit(UiTextResponseOptions.textResponseEvent.Retry()),
    Rated: ($, { rating }) =>
      $.evolve({ rated: rating }).emit(
        UiTextResponseOptions.textResponseEvent.Feedback({ rating }),
      ),
  },
  view: (h, model) => {
    const s = textResponseStyles(h.reads.theme);
    const { status, label, text, hasRetry, hasFeedback } = h.props;
    const runs = (block: { readonly inlines: ReadonlyArray<Inline> }) =>
      block.inlines.map((run, at) => inline(h, s, run, at));
    return h.view
      .style(s.root.view)
      .prop('accessibilityState', { busy: status === 'streaming' })
      .children(
        h.view.style(s.label.view).children(h.text.style(s.label.text).children(label)),
        status === 'refused'
          ? h.view
              .key('refused')
              .style(s.notice.view)
              .children(
                h.text
                  .style(s.noticeText.text)
                  .children(UiTextResponseOptions.refusalLine(h.props)),
                Boolean(h.props.refusalAlternative) &&
                  h.text.key('hint').style(s.hint.text).children(h.props.refusalAlternative),
              )
          : h.view
              .key('prose')
              .style(s.prose.view)
              .children(
                UiTextResponseOptions.parseBlocks(text).map((block, index) =>
                  block.kind === 'item'
                    ? h.view
                        .key(`i${index}`)
                        .style(s.item.view)
                        .children(
                          h.text
                            .style({ ...s.paragraph.text, ...s.bullet.text })
                            .children('\u2022'),
                          h.text
                            .style({ ...s.paragraph.text, ...s.itemText.view })
                            .children(runs(block)),
                        )
                    : h.text.key(`p${index}`).style(s.paragraph.text).children(runs(block)),
                ),
              ),
        status === 'stopped' &&
          h.view
            .key('stopped')
            .style(s.notice.view)
            .prop('accessibilityLiveRegion', 'polite')
            .children(h.text.style(s.noticeText.text).children(UiTextResponseOptions.stoppedLine)),
        status === 'failed' &&
          h.view
            .key('failed')
            .style({ ...s.notice.view, ...s.failed.view })
            .prop('accessibilityRole', 'alert')
            .children(
              h.text.style(s.noticeText.text).children(UiTextResponseOptions.failedLine),
              hasRetry &&
                h.view
                  .key('retry')
                  .style(s.actions.view)
                  .children(
                    button(h, {
                      variant: 'outline',
                      label: 'Try again',
                      onPress: UiTextResponseOptions.textResponseMessage.Retried(),
                    }),
                  ),
            ),
        status === 'complete' &&
          hasFeedback &&
          h.view
            .key('feedback')
            .style(s.actions.view)
            .prop('accessibilityLabel', 'Rate this answer')
            .children(
              model.rated
                ? h.text
                    .key('thanks')
                    .style(s.hint.text)
                    .prop('accessibilityLiveRegion', 'polite')
                    .children(UiTextResponseOptions.thanksLine)
                : [
                    button(h, {
                      variant: 'outline',
                      label: 'Helpful',
                      onPress: UiTextResponseOptions.textResponseMessage.Rated({
                        rating: 'helpful',
                      }),
                    }),
                    button(h, {
                      variant: 'outline',
                      label: 'Not helpful',
                      onPress: UiTextResponseOptions.textResponseMessage.Rated({
                        rating: 'not-helpful',
                      }),
                    }),
                  ],
            ),
      );
  },
});

/**
 * An answer with its state: an "AI-generated" label, markdown prose, and a notice for a stopped,
 * failed or refused answer. A complete answer shows rating buttons when `onFeedback` is set.
 */
export const textResponse = <M>(h: ThemedH<M>, options: TextResponseOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: UiTextResponseOptions.textResponseProps(options),
    onEmit: UiTextResponseOptions.textResponseEmit(options),
  });
