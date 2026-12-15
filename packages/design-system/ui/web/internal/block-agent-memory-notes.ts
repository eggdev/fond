import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentMemoryData from '@repo/design-system/ui/block-agent-memory-data';
import type { Note } from '@repo/design-system/ui/block-agent-memory-data';
import * as BlockAgentMemoryState from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentMemory as styles } from '@repo/design-system/ui/styles/block-agent-memory';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { noteRowMarker } from '@repo/design-system/ui/web/internal/block-agent-memory-marker.stylex';
import { blockAgentMemoryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-memory.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Pencil, Trash2 } from 'lucide';

type H = Html.H<typeof BlockAgentMemoryState.MemoryMessage.Type>;

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, ...extra).className ?? '');

const dot = (h: H, tone: (typeof BlockAgentMemoryData.CATEGORIES)[number]['tone'], lift: boolean) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(InternalAgentKit.css(kit.dot, kit.dot2, lift && styles.rowDot))
    .style({ backgroundColor: AgentKit.toneColors[tone].solid });

const iconButton = (
  h: H,
  label: string,
  title: string,
  on: typeof BlockAgentMemoryState.MemoryMessage.Type,
  glyph: typeof Pencil,
) =>
  h.button
    .attr('type', 'button')
    .attr('aria-label', label)
    .attr('title', title)
    .class(InternalAgentKit.css(styles.iconButton, web.iconButton))
    .on('click', on)
    .children(icon(h, { icon: glyph, size: 14 }));

const editRow = (h: H, model: MemoryModel, n: Note) => {
  const c = BlockAgentMemoryData.categoryOf(n.cat);
  return h.li
    .key(`note-${n.id}`)
    .class(InternalAgentKit.css(styles.row, styles.rowEdit))
    .children(
      dot(h, c.tone, false),
      field(h, styles.editField)
        .attr('aria-label', 'Edit note')
        .attr('autocomplete', 'off')
        .value(model.editText)
        .onMount(FocusOnMount({}))
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentMemoryState.MemoryMessage.EditTyped({ value }),
        )
        .on(
          'keydown',
          ({ key }: { readonly key: string }) => {
            if (key === 'Enter') {
              return BlockAgentMemoryState.MemoryMessage.EditSaved();
            }
            return key === 'Escape'
              ? BlockAgentMemoryState.MemoryMessage.EditCancelled()
              : undefined;
          },
          { preventDefault: true },
        ),
      InternalAgentKit.agentButton(h, { variant: 'primary', height: 8, pad: 3 })
        .on('click', BlockAgentMemoryState.MemoryMessage.EditSaved())
        .children('Save'),
      InternalAgentKit.agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
        .on('click', BlockAgentMemoryState.MemoryMessage.EditCancelled())
        .children('Cancel'),
    );
};

const noteRow = (h: H, model: MemoryModel, n: Note) => {
  if (model.editing === n.id) {
    return editRow(h, model, n);
  }
  const c = BlockAgentMemoryData.categoryOf(n.cat);
  return h.li
    .key(`note-${n.id}`)
    .class(stylex.props(styles.row, noteRowMarker).className ?? '')
    .children(
      dot(h, c.tone, true),
      h.div
        .class(InternalAgentKit.css(styles.rowBody))
        .children(
          h.p.class(InternalAgentKit.css(styles.note)).children(n.text),
          h.p.class(InternalAgentKit.css(styles.source, web.reveal)).children(n.source),
        ),
      h.div
        .class(InternalAgentKit.css(styles.actions, web.reveal))
        .children(
          iconButton(
            h,
            `Edit note: ${n.text}`,
            'Edit',
            BlockAgentMemoryState.MemoryMessage.EditStarted({ id: n.id }),
            Pencil,
          ),
          iconButton(
            h,
            `Forget note: ${n.text}`,
            'Forget',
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
) =>
  h.li
    .key('writing')
    .class(InternalAgentKit.css(styles.row))
    .children(
      dot(h, tone, true),
      h.p
        .class(InternalAgentKit.css(styles.note, styles.noteWriting))
        .children(
          AgentKit.revealed(
            BlockAgentMemoryState.suggestionWords,
            model.tick - BlockAgentMemoryData.LEAD,
          ),
          InternalAgentKit.caret(h),
        ),
    );

/** One section per category: its title, its notes and, while it is written, the new note. */
export const groups = (
  h: H,
  model: MemoryModel,
  visible: ReadonlyArray<Note>,
  writingCat: string,
) =>
  BlockAgentMemoryData.CATEGORIES.map((c) => {
    const rows = visible.filter((n) => n.cat === c.id);
    const writing =
      model.saving === 'live' &&
      writingCat === c.id &&
      model.tick > BlockAgentMemoryData.LEAD &&
      (model.filter === 'All' || model.filter === c.id);
    if (rows.length === 0 && !writing) {
      return null;
    }
    return h.section
      .key(`group-${c.id}`)
      .attr('aria-label', c.id)
      .class(InternalAgentKit.css(styles.group))
      .children(
        h.h3
          .class(InternalAgentKit.css(styles.groupTitle))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(InternalAgentKit.css(styles.groupBar))
              .style({ backgroundColor: AgentKit.toneColors[c.tone].solid }),
            c.id,
          ),
        h.ul.class(InternalAgentKit.css(styles.rows)).children(
          rows.map((n) => noteRow(h, model, n)),
          writing && writingRow(h, model, c.tone),
        ),
      );
  });
