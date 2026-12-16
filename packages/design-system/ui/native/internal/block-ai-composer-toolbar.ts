import { Pressable } from '@effect/ui-native/kit';
import type { MenuItem } from '@repo/design-system/ui/block-ai-composer-data';
import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel } from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockAiComposer } from '@repo/design-system/ui/native/styles/block-ai-composer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconOptions } from '@repo/design-system/ui/options';
import { Globe, Lightbulb, Mic, X } from 'lucide';

type H = ThemedH<typeof BlockAiComposerState.ComposerMessage.Type>;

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
) => {
  const s = blockAiComposer(h.reads.theme);
  const { theme } = h.reads;
  return Pressable(h, { onPress: o.onPress, props: { hitSlop: 6, pressedStyle: { opacity: 0.8 } } })
    .key(o.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.label)
    .prop('accessibilityState', { selected: o.pressed })
    .style({ ...s.toggle.view, ...(o.pressed ? s.toggleOn.view : {}) })
    .children(
      icon(h, { icon: o.icon, size: 14, color: o.pressed ? nativeColor(o.tone) : theme.fgMuted }),
      h.text.style({ ...s.toggle.text, ...(o.pressed ? s.toggleOn.text : {}) }).children(o.label),
    );
};

/** The `/command` and `@mention` list under the field: a tap inserts the item. */
export const listbox = (
  h: H,
  model: ComposerModel,
  kind: 'command' | 'mention',
  items: ReadonlyArray<MenuItem>,
) => {
  const s = blockAiComposer(h.reads.theme);
  return h.view
    .key('menu')
    .prop('accessibilityLabel', kind === 'command' ? 'Commands' : 'People and places')
    .style(s.menu.view)
    .children(
      items.map((item, i) =>
        Pressable(h, {
          onPress: BlockAiComposerState.ComposerMessage.Chose({ index: i }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(`menu-${item.value}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${item.value}, ${item.hint}`)
          .prop('accessibilityState', { selected: i === model.pick })
          .style({ ...s.option.view, ...(i === model.pick ? s.optionOn.view : {}) })
          .children(
            h.text.style(s.optionValue.text).children(item.value),
            h.text.style(s.optionHint.text).children(item.hint),
          ),
      ),
    );
};

/** The chips of the files that are attached. */
export const chips = (h: H, model: ComposerModel) => {
  const s = blockAiComposer(h.reads.theme);
  return model.files.length === 0
    ? null
    : h.view
        .prop('accessibilityLabel', 'Attached files')
        .style(s.chips.view)
        .children(
          model.files.map((f) =>
            h.view
              .key(`file-${f.name}`)
              .style(s.chip.view)
              .children(
                h.text.prop('numberOfLines', 1).style(s.chipName.text).children(f.name),
                h.text.style(s.chipSize.text).children(BlockReplyData.formatBytes(f.size)),
                AgentKit.iconButton(h, {
                  variant: 'ghost',
                  px: 6,
                  label: `Remove ${f.name}`,
                  onPress: BlockAiComposerState.ComposerMessage.Removed({ name: f.name }),
                })
                  .key(`remove-${f.name}`)
                  .children(icon(h, { icon: X, size: 12, color: h.reads.theme.fgMuted })),
              ),
          ),
        );
};

/**
 * The two toggles, the model and effort picker, the microphone and Send. A phone
 * has no file chooser here, so there is no Attach button.
 */
export const toolbar = (h: H, model: ComposerModel, busy: boolean) => {
  const s = blockAiComposer(h.reads.theme);
  const { theme } = h.reads;
  const current = BlockReplyData.modelOf(model.modelId);
  const effort = BlockReplyData.effortOf(model.effort);
  return h.view.style(s.toolbar.view).children(
    h.view.style(s.left.view).children(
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
    h.view.style(s.right.view).children(
      dropdownMenu(h, {
        key: 'model',
        trigger: { label: `${current.name} ${effort.label}, model and effort`, variant: 'ghost' },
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
      Pressable(h, {
        onPress: BlockAiComposerState.ComposerMessage.ToggledMic(),
        props: { hitSlop: 6, pressedStyle: { opacity: 0.8 } },
      })
        .key('mic')
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', model.listening ? 'Stop dictating' : 'Dictate')
        .prop('accessibilityState', { selected: model.listening })
        .style({ ...s.iconTarget.view, ...(model.listening ? s.iconTargetOn.view : {}) })
        .children(
          icon(h, {
            icon: Mic,
            size: 16,
            color: model.listening ? nativeColor(BlockReplyData.SUCCESS) : theme.fgMuted,
          }),
          model.listening &&
            h.view
              .prop('accessibilityElementsHidden', true)
              .style({ ...s.listening.view, backgroundColor: nativeColor(BlockReplyData.SUCCESS) }),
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
