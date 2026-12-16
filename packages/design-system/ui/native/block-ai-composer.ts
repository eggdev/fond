import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAiComposerData from '@repo/design-system/ui/block-ai-composer-data';
import type { BlockAiComposerOptions } from '@repo/design-system/ui/block-ai-composer-options';
import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { icon } from '@repo/design-system/ui/native/icon';
import { replyPanel } from '@repo/design-system/ui/native/internal/block-ai-composer-reply';
import * as BlockAiComposerToolbar from '@repo/design-system/ui/native/internal/block-ai-composer-toolbar';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiComposer as blockAiComposerStyles } from '@repo/design-system/ui/native/styles/block-ai-composer';
import { textarea } from '@repo/design-system/ui/native/textarea';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Sparkles } from 'lucide';

const Control = Native.component({
  ...BlockAiComposerState.composerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiComposerState.composerState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAiComposerStyles(h.reads.theme);
    const v = BlockAiComposerState.composerView(model);
    const { busy, menuOpen } = v;
    return h.view
      .prop('accessibilityLabel', 'Prompt box')
      .style({ ...kit.surface.view, ...s.section.view })
      .children(
        h.view
          .style(s.title.view)
          .children(
            icon(h, { icon: Sparkles, size: 20, color: nativeColor(BlockReplyData.SUCCESS) }),
            h.text
              .prop('accessibilityRole', 'header')
              .style(s.title.text)
              .children('What should Fern help with today?'),
          ),
        h.view.style(s.form.view).children(
          textarea(h)
            .style({ ...s.field.view, ...s.field.text })
            .prop('accessibilityLabel', 'Message Fern')
            .prop('placeholder', 'Ask anything. Type / for commands or @ to mention someone')
            .prop('returnKeyType', 'send')
            .prop('submitBehavior', 'submit')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAiComposerState.ComposerMessage.Typed({ value, caret: value.length }),
            )
            .on('submit', () => BlockAiComposerState.ComposerMessage.Submitted()),
          BlockAiComposerToolbar.chips(h, model),
          BlockAiComposerToolbar.toolbar(h, model, busy),
          menuOpen &&
            v.token !== null &&
            BlockAiComposerToolbar.listbox(h, model, v.token.kind, v.items),
        ),
        model.phase !== 'idle' && replyPanel(h, model, v),
        model.phase === 'idle' &&
          !menuOpen &&
          h.view
            .prop('accessibilityLabel', 'Suggestions')
            .style(s.suggestions.view)
            .children(
              BlockAiComposerData.SUGGESTIONS.map((text) =>
                Pressable(h, {
                  onPress: BlockAiComposerState.ComposerMessage.Suggested({ text }),
                  props: { pressedStyle: { opacity: 0.8 } },
                })
                  .key(`suggest-${text}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', text)
                  .style(s.suggestion.view)
                  .children(h.text.style(s.suggestion.text).children(text)),
              ),
            ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
          .children(v.status),
      );
  },
});

/**
 * A prompt box: write a request with `/commands` and `@mentions`, pick a model
 * and an effort, and send it. There is no model behind it: a sent request gets a
 * canned reply that streams word by word, and Stop ends it. A phone has no file
 * chooser here, so there is no Attach button.
 */
export function blockAiComposer<M>(h: ThemedH<M>, options: BlockAiComposerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
