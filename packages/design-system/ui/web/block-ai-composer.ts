import * as BlockAiComposerData from '@repo/design-system/ui/block-ai-composer-data';
import type { BlockAiComposerOptions } from '@repo/design-system/ui/block-ai-composer-options';
import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel } from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { agentKit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { replyPanel } from '@repo/design-system/ui/web/internal/block-ai-composer-reply';
import * as BlockAiComposerToolbar from '@repo/design-system/ui/web/internal/block-ai-composer-toolbar';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Sparkles } from 'lucide';

type KeyInfo = {
  readonly key: string;
  readonly shift: boolean;
  readonly composing: boolean;
};

/** The keys of the open `/command` or `@mention` list. */
const listKey = (e: KeyInfo, pick: number) => {
  if (e.key === 'ArrowDown') {
    return BlockAiComposerState.ComposerMessage.Moved({ delta: 1 });
  }
  if (e.key === 'ArrowUp') {
    return BlockAiComposerState.ComposerMessage.Moved({ delta: -1 });
  }
  if (e.key === 'Enter' || e.key === 'Tab') {
    return BlockAiComposerState.ComposerMessage.Chose({ index: pick });
  }
  return e.key === 'Escape' ? BlockAiComposerState.ComposerMessage.Dismissed() : undefined;
};

/** Enter sends; with nothing to send, or while a reply streams, it does nothing (and keeps the line from breaking). */
const enter = (model: ComposerModel, busy: boolean) =>
  model.draft.trim() === '' || busy
    ? BlockAiComposerState.ComposerMessage.Moved({ delta: 0 })
    : BlockAiComposerState.ComposerMessage.Submitted();

/** What a key in the field does: pick from the list, stop a reply, or send. */
const composerKey = (e: KeyInfo, model: ComposerModel, menuOpen: boolean, busy: boolean) => {
  if (e.composing) {
    return;
  }
  const picked = menuOpen ? listKey(e, model.pick) : undefined;
  const stop =
    e.key === 'Escape' && busy ? BlockAiComposerState.ComposerMessage.Stopped() : undefined;
  const send = e.key === 'Enter' && !e.shift ? enter(model, busy) : undefined;
  return picked ?? stop ?? send;
};

const Control = Html.component(BlockAiComposerState.composerSpec).make({
  ...BlockAiComposerState.composerState,
  view: (h, model) => {
    const v = BlockAiComposerState.composerView(model);
    const { busy, menuOpen } = v;
    return h.section
      .attr('aria-label', 'Prompt box')
      .class(AgentKit.css(agentKit.surface, styles.section), h.props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && busy ? BlockAiComposerState.ComposerMessage.Stopped() : undefined,
        {
          preventDefault: false,
        },
      )
      .children(
        h.h2
          .class(AgentKit.css(styles.title, web.tight))
          .children(
            icon(h, { icon: Sparkles, size: 20, color: BlockReplyData.SUCCESS }),
            'What should Fern help with today?',
          ),
        h.form
          .class(AgentKit.css(styles.form))
          .on('submit', BlockAiComposerState.ComposerMessage.Submitted(), { preventDefault: true })
          .children(
            h.textarea
              .class(
                stylex.props(textField.field, textField['multiline'], web.field, styles.field)
                  .className ?? '',
              )
              .attr('aria-label', 'Message Fern')
              .attr('placeholder', 'Ask anything. Type / for commands or @ to mention someone')
              .attr('rows', '1')
              .attr('role', 'combobox')
              .attr('aria-autocomplete', 'list')
              .attr('aria-expanded', menuOpen ? 'true' : 'false')
              .attr('aria-controls', 'ai-composer-menu')
              .attr(
                'aria-activedescendant',
                menuOpen ? `ai-composer-option-${model.pick}` : undefined,
              )
              .value(model.draft)
              .on(
                'input',
                ({
                  value,
                  selectionStart,
                }: {
                  readonly value: string;
                  readonly selectionStart: number | null;
                }) =>
                  BlockAiComposerState.ComposerMessage.Typed({
                    value,
                    caret: selectionStart ?? value.length,
                  }),
              )
              .on('keydown', (e: KeyInfo) => composerKey(e, model, menuOpen, busy), {
                preventDefault: true,
              }),
            BlockAiComposerToolbar.chips(h, model),
            BlockAiComposerToolbar.toolbar(h, model, busy),
            menuOpen &&
              v.token !== null &&
              BlockAiComposerToolbar.listbox(h, model, v.token.kind, v.items),
          ),
        model.phase !== 'idle' && replyPanel(h, model, v),
        model.phase === 'idle' &&
          !menuOpen &&
          h.div
            .attr('role', 'group')
            .attr('aria-label', 'Suggestions')
            .class(AgentKit.css(styles.suggestions))
            .children(
              BlockAiComposerData.SUGGESTIONS.map((text) =>
                h.button
                  .key(`suggest-${text}`)
                  .attr('type', 'button')
                  .class(AgentKit.css(styles.suggestion, web.suggestion))
                  .on('click', BlockAiComposerState.ComposerMessage.Suggested({ text }))
                  .children(text),
              ),
            ),
        h.p.attr('role', 'status').class(AgentKit.srOnly).children(v.status),
      );
  },
});

/**
 * A prompt box: write a request with `/commands`, `@mentions` and files, pick a
 * model and an effort, and send it. There is no model behind it: a sent request
 * gets a canned reply that streams word by word, and Stop or Escape ends it.
 */
export function blockAiComposer<M>(h: Html.H<M>, options: BlockAiComposerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
