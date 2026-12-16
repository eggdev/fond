import { Pressable } from '@effect/ui-native/kit';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentMemoryData from '@repo/design-system/ui/block-agent-memory-data';
import type { Note } from '@repo/design-system/ui/block-agent-memory-data';
import * as BlockAgentMemoryState from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentMemory } from '@repo/design-system/ui/native/styles/block-agent-memory';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pencil, Trash2 } from 'lucide';

type H = ThemedH<typeof BlockAgentMemoryState.MemoryMessage.Type>;
type Style = Parameters<H['input']['style']>[0];

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, extra: Style) => {
  const tf = textField(h.reads.theme);
  return h.input
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .style({ ...tf.field.view, ...tf.field.text, ...tf.regular.view, ...extra });
};

const dot = (
  h: H,
  tone: (typeof BlockAgentMemoryData.CATEGORIES)[number]['tone'],
  lift: boolean,
) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({
      ...kit.dot.view,
      ...kit.dot2.view,
      ...(lift && s.rowDot.view),
      backgroundColor: AgentKit.toneColors[tone].solid,
    });
};

const iconButton = (
  h: H,
  label: string,
  on: typeof BlockAgentMemoryState.MemoryMessage.Type,
  glyph: typeof Pencil,
) => {
  const s = blockAgentMemory(h.reads.theme);
  return Pressable(h, { onPress: on, props: { hitSlop: 8, pressedStyle: { opacity: 0.6 } } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .style(s.iconButton.view)
    .children(icon(h, { icon: glyph, size: 14, color: h.reads.theme.fgMuted }));
};

const editRow = (h: H, model: MemoryModel, n: Note) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key(`note-${n.id}`)
    .style({ ...s.row.view, ...s.rowEdit.view })
    .children(
      dot(h, BlockAgentMemoryData.categoryOf(n.cat).tone, false),
      field(h, s.editField.view)
        .prop('accessibilityLabel', 'Edit note')
        .prop('autoFocus', true)
        .prop('returnKeyType', 'done')
        .prop('submitBehavior', 'submit')
        .value(model.editText)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentMemoryState.MemoryMessage.EditTyped({ value }),
        )
        .on('submit', () => BlockAgentMemoryState.MemoryMessage.EditSaved()),
      button(h, {
        variant: 'primary',
        size: 'sm',
        onPress: BlockAgentMemoryState.MemoryMessage.EditSaved(),
        label: 'Save',
      }),
      button(h, {
        variant: 'ghost',
        size: 'sm',
        onPress: BlockAgentMemoryState.MemoryMessage.EditCancelled(),
        label: 'Cancel',
      }),
    );
};

const noteRow = (h: H, model: MemoryModel, n: Note) => {
  if (model.editing === n.id) {
    return editRow(h, model, n);
  }
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key(`note-${n.id}`)
    .style(s.row.view)
    .children(
      dot(h, BlockAgentMemoryData.categoryOf(n.cat).tone, true),
      h.view
        .style(s.rowBody.view)
        .children(
          h.text.style(s.note.text).children(n.text),
          h.text.style(s.source.text).children(n.source),
        ),
      h.view
        .style(s.actions.view)
        .children(
          iconButton(
            h,
            `Edit note: ${n.text}`,
            BlockAgentMemoryState.MemoryMessage.EditStarted({ id: n.id }),
            Pencil,
          ),
          iconButton(
            h,
            `Forget note: ${n.text}`,
            BlockAgentMemoryState.MemoryMessage.Forgot({ id: n.id }),
            Trash2,
          ),
        ),
    );
};

/** The note being written from today's chat, one word at a time. */
const writingRow = (
  h: H,
  model: MemoryModel,
  tone: (typeof BlockAgentMemoryData.CATEGORIES)[number]['tone'],
) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key('writing')
    .style(s.row.view)
    .children(
      dot(h, tone, true),
      h.text
        .style({ ...s.note.text, ...s.noteWriting.text })
        .children(
          AgentKit.revealed(
            BlockAgentMemoryState.suggestionWords,
            model.tick - BlockAgentMemoryData.LEAD,
          ),
          InternalAgentKit.caret(h),
        ),
    );
};

/** One section per category: its title, its notes and, while it is written, the new note. */
export const groups = (
  h: H,
  model: MemoryModel,
  visible: ReadonlyArray<Note>,
  writingCat: string,
) => {
  const s = blockAgentMemory(h.reads.theme);
  return BlockAgentMemoryData.CATEGORIES.map((c) => {
    const rows = visible.filter((n) => n.cat === c.id);
    const writing =
      model.saving === 'live' &&
      writingCat === c.id &&
      model.tick > BlockAgentMemoryData.LEAD &&
      (model.filter === 'All' || model.filter === c.id);
    if (rows.length === 0 && !writing) {
      return null;
    }
    return h.view
      .key(`group-${c.id}`)
      .prop('accessibilityLabel', c.id)
      .style(s.group.view)
      .children(
        h.view.style(s.groupTitle.view).children(
          h.view.style({
            ...s.groupBar.view,
            backgroundColor: AgentKit.toneColors[c.tone].solid,
          }),
          h.text.prop('accessibilityRole', 'header').style(s.groupTitle.text).children(c.id),
        ),
        h.view.style(s.rows.view).children(
          rows.map((n) => noteRow(h, model, n)),
          writing && writingRow(h, model, c.tone),
        ),
      );
  });
};
