import type { MenuItem } from '@repo/design-system/ui/block-ai-composer-data';
import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel } from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import type { IconOptions } from '@repo/design-system/ui/options';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import * as BlockReplyParts from '@repo/design-system/ui/web/internal/block-reply-parts';
import type { Html } from 'effect/ui/html';
import { ChevronDown, Globe, Lightbulb, Mic, Paperclip, X } from 'lucide';

type H = Html.H<typeof BlockAiComposerState.ComposerMessage.Type>;

const toggle = (
  h: H,
  o: {
    key: string;
    label: string;
    pressed: boolean;
    icon: IconOptions['icon'];
    tone: string;
    onPress: typeof BlockAiComposerState.ComposerMessage.Type;
  },
) =>
  h.button
    .key(o.key)
    .attr('type', 'button')
    .attr('aria-pressed', o.pressed ? 'true' : 'false')
    .class(
      AgentKit.css(
        styles.toggle,
        web.hoverBg,
        o.pressed ? styles.toggleOn : null,
        o.pressed ? web.ink : web.muted,
      ),
    )
    .on('click', o.onPress)
    .children(
      icon(h, { icon: o.icon, size: 14, color: o.pressed ? o.tone : 'currentColor' }),
      o.label,
    );

/** The `/command` and `@mention` list under the field. */
export const listbox = (
  h: H,
  model: ComposerModel,
  kind: 'command' | 'mention',
  items: ReadonlyArray<MenuItem>,
) =>
  h.div
    .key('menu')
    .attr('id', 'ai-composer-menu')
    .attr('role', 'listbox')
    .attr('aria-label', kind === 'command' ? 'Commands' : 'People and places')
    .class(AgentKit.css(styles.menu, web.menu))
    .children(
      items.map((item, i) =>
        h.button
          .key(`menu-${item.value}`)
          .attr('id', `ai-composer-option-${i}`)
          .attr('type', 'button')
          .attr('role', 'option')
          .attr('tabindex', '-1')
          .attr('aria-selected', i === model.pick ? 'true' : 'false')
          .class(
            AgentKit.css(
              styles.option,
              web.option,
              i === model.pick && styles.optionOn,
              i === model.pick && web.optionOn,
            ),
          )
          .on('pointerdown', BlockAiComposerState.ComposerMessage.Chose({ index: i }), {
            preventDefault: true,
          })
          .children(
            h.span.class(AgentKit.css(styles.optionValue)).children(item.value),
            h.span.class(AgentKit.css(styles.optionHint)).children(item.hint),
          ),
      ),
    );

/** The chips of the files that are attached. */
export const chips = (h: H, model: ComposerModel) =>
  model.files.length === 0
    ? null
    : h.ul
        .attr('aria-label', 'Attached files')
        .class(AgentKit.css(styles.chips, web.plain))
        .children(
          model.files.map((f) =>
            h.li
              .key(`file-${f.name}`)
              .class(AgentKit.css(styles.chip))
              .children(
                h.span.class(AgentKit.css(styles.chipName, web.chipName)).children(f.name),
                h.span
                  .class(AgentKit.css(styles.chipSize))
                  .children(BlockReplyData.formatBytes(f.size)),
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove ${f.name}`)
                  .class(AgentKit.css(styles.chipRemove, web.remove))
                  .on('click', BlockAiComposerState.ComposerMessage.Removed({ name: f.name }))
                  .children(icon(h, { icon: X, size: 12 })),
              ),
          ),
        );

/** Attach, the two toggles, the model and effort picker, the microphone and Send. */
export const toolbar = (h: H, model: ComposerModel, busy: boolean) => {
  const current = BlockReplyData.modelOf(model.modelId);
  const effort = BlockReplyData.effortOf(model.effort);
  return h.div.class(AgentKit.css(styles.toolbar)).children(
    h.div.class(AgentKit.css(styles.left)).children(
      h.label
        .attr('title', 'Attach files')
        .class(AgentKit.css(styles.iconTarget, web.label))
        .children(
          h.span.class(AgentKit.srOnly).children('Attach files'),
          icon(h, { icon: Paperclip, size: 16 }),
          h.input
            .attr('type', 'file')
            .attr('multiple', '')
            .attr('aria-label', 'Attach files')
            .class(AgentKit.css(web.file))
            .on('change', ({ files }: { readonly files: ReadonlyArray<File> }) =>
              files.length === 0
                ? undefined
                : BlockAiComposerState.ComposerMessage.Attached({
                    files: files.map((f) => ({ name: f.name, size: f.size })),
                  }),
            ),
        ),
      toggle(h, {
        key: 'web',
        label: 'Web search',
        pressed: model.web,
        icon: Globe,
        tone: BlockReplyData.SUCCESS,
        onPress: BlockAiComposerState.ComposerMessage.ToggledWeb(),
      }),
      toggle(h, {
        key: 'think',
        label: 'Extended thinking',
        pressed: model.thinking,
        icon: Lightbulb,
        tone: BlockColors.hueColors.violet.ink,
        onPress: BlockAiComposerState.ComposerMessage.ToggledThinking(),
      }),
    ),
    h.div.class(AgentKit.css(styles.right)).children(
      dropdownMenu(h, {
        key: 'model',
        align: 'end',
        side: 'top',
        className: AgentKit.css(styles.menuModels),
        trigger: h.button
          .attr('type', 'button')
          .attr('aria-label', `${current.name} ${effort.label}, model and effort`)
          .class(AgentKit.css(styles.modelButton, web.solidHover, web.pickerOpen))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(AgentKit.css(styles.dot))
              .style({ backgroundColor: current.dot }),
            h.span.class(AgentKit.css(styles.modelName)).children(current.name),
            ' ',
            h.span.class(AgentKit.css(styles.modelEffort)).children(effort.label),
            icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
          ),
        nodes: [
          MenuNodes.menuLabel({}, 'Model'),
          MenuNodes.menuRadioGroup(
            {
              value: model.modelId,
              onValueChange: (id: string) =>
                BlockAiComposerState.ComposerMessage.PickedModel({ id }),
            },
            ...BlockReplyData.MODELS.slice(0, 3).map((m) =>
              MenuNodes.menuRadioItem({ value: m.id, label: m.name }),
            ),
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuLabel({}, 'Effort'),
          MenuNodes.menuRadioGroup(
            {
              value: model.effort,
              onValueChange: (id: string) =>
                BlockAiComposerState.ComposerMessage.PickedEffort({ id }),
            },
            ...BlockReplyData.EFFORTS.map((e) =>
              MenuNodes.menuRadioItem({ value: e.id, label: e.label }),
            ),
          ),
        ],
      }),
      h.button
        .attr('type', 'button')
        .attr('aria-label', model.listening ? 'Stop dictating' : 'Dictate')
        .attr('aria-pressed', model.listening ? 'true' : 'false')
        .class(
          AgentKit.css(
            styles.iconTarget,
            web.solidHover,
            model.listening ? styles.iconTargetOn : null,
            model.listening ? web.ink : web.muted,
          ),
        )
        .on('click', BlockAiComposerState.ComposerMessage.ToggledMic())
        .children(
          icon(h, {
            icon: Mic,
            size: 16,
            color: model.listening ? BlockReplyData.SUCCESS : 'currentColor',
          }),
          model.listening &&
            h.span
              .attr('aria-hidden', 'true')
              .class(AgentKit.css(styles.listening, web.pulse))
              .style({ backgroundColor: BlockReplyData.SUCCESS }),
        ),
      BlockReplyParts.sendButton(h, {
        key: 'send',
        label: 'Send',
        busy,
        disabled: model.draft.trim() === '',
        onSend: BlockAiComposerState.ComposerMessage.Submitted(),
        onStop: BlockAiComposerState.ComposerMessage.Stopped(),
        small: true,
      }),
    ),
  );
};
