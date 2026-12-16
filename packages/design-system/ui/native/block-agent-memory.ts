import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentMemoryData from '@repo/design-system/ui/block-agent-memory-data';
import { defaultMemoryWordMs } from '@repo/design-system/ui/block-agent-memory-options';
import type { AgentMemoryOptions } from '@repo/design-system/ui/block-agent-memory-options';
import * as BlockAgentMemoryState from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { button } from '@repo/design-system/ui/native/button';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAgentMemoryNotes from '@repo/design-system/ui/native/internal/block-agent-memory-notes';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentMemory } from '@repo/design-system/ui/native/styles/block-agent-memory';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, Search, Sparkles, Undo2, X } from 'lucide';

type H = ThemedH<typeof BlockAgentMemoryState.MemoryMessage.Type>;

const header = (h: H, model: MemoryModel, used: number) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentMemory(h.reads.theme);
  return h.view.style(s.header.view).children(
    h.view.style(kit.headerText.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({ ...kit.title.text, ...s.title.text })
        .children('What Fern remembers'),
      h.text.style(kit.sub.text).children('Notes Fern keeps about you between chats.'),
    ),
    h.view.style(s.gauge.view).children(
      h.view
        .style(s.gaugeRow.view)
        .children(
          h.text.style(s.gaugeLabel.text).children('Memory used'),
          rollingNumber(h, { key: 'memory-used', text: `${used}%` }).style(s.gaugeValue.text),
        ),
      h.view
        .prop('accessibilityElementsHidden', true)
        .prop('importantForAccessibility', 'no-hide-descendants')
        .style(s.meter.view)
        .children(
          BlockAgentMemoryData.CATEGORIES.filter(
            (c) => BlockAgentMemoryData.countOf(model.notes, c.id) > 0,
          ).map((c) =>
            h.view.key(`meter-${c.id}`).style({
              ...s.bar.view,
              ...(!model.useMemories && s.barOff.view),
              width: BlockAgentMemoryData.countOf(model.notes, c.id) * 9,
              backgroundColor: AgentKit.toneColors[c.tone].solid,
            }),
          ),
        ),
      h.view
        .prop('accessibilityLabel', 'Categories')
        .style(s.legend.view)
        .children(
          BlockAgentMemoryData.CATEGORIES.map((c) =>
            h.view
              .key(`legend-${c.id}`)
              .style(s.legendItem.view)
              .children(
                h.view.style({
                  ...kit.dot.view,
                  ...kit.dot15.view,
                  backgroundColor: AgentKit.toneColors[c.tone].solid,
                }),
                h.text.style(s.legend.text).children(c.id),
              ),
          ),
        ),
    ),
  );
};

const toggles = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view.style(s.toggles.view).children(
    h.view.style(s.toggle.view).children(
      h.text.style(s.toggle.text).children('Use saved memories'),
      switchControl(h, {
        key: 'memory-saved',
        checked: model.useMemories,
        onCheckedChange: (on) => BlockAgentMemoryState.MemoryMessage.UseMemories({ on }),
        attrs: { 'aria-label': 'Use saved memories' },
      }),
    ),
    h.view.style(s.toggle.view).children(
      h.text.style(s.toggle.text).children('Use chat history'),
      switchControl(h, {
        key: 'memory-history',
        checked: model.useHistory,
        onCheckedChange: (on) => BlockAgentMemoryState.MemoryMessage.UseHistory({ on }),
        attrs: { 'aria-label': 'Use chat history' },
      }),
    ),
  );
};

const filterButton = (h: H, model: MemoryModel, id: string) => {
  const s = blockAgentMemory(h.reads.theme);
  const kit = agentKit(h.reads.theme);
  const on = model.filter === id;
  const cat = id === 'All' ? null : BlockAgentMemoryData.categoryOf(id);
  const count = BlockAgentMemoryData.countOf(model.notes, id);
  const text = { ...s.filter.text, ...(on && s.filterOn.text) };
  return Pressable(h, {
    onPress: BlockAgentMemoryState.MemoryMessage.Filtered({ cat: id }),
    props: { pressedStyle: { opacity: 0.7 } },
  })
    .key(`filter-${id}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `${id}, ${count}`)
    .prop('accessibilityState', { selected: on })
    .style({ ...s.filter.view, ...(on && s.filterOn.view) })
    .children(
      cat !== null &&
        h.view.style({
          ...kit.dot.view,
          ...kit.dot15.view,
          backgroundColor: AgentKit.toneColors[cat.tone].solid,
        }),
      h.text.style(text).children(id),
      h.text.style(s.filterCount.text).children(String(count)),
    );
};

const filters = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', 'Filter notes')
    .style(s.filters.view)
    .children(
      ['All', ...BlockAgentMemoryData.CATEGORIES.map((c) => c.id)].map((id) =>
        filterButton(h, model, id),
      ),
      button(h, {
        variant: 'ghost',
        size: 'sm',
        onPress: BlockAgentMemoryState.MemoryMessage.SearchToggled(),
        label: model.searching ? 'Close search' : 'Search',
      })
        .key('memory-search-toggle')
        .prop('accessibilityState', { expanded: model.searching })
        .children(icon(h, { icon: model.searching ? X : Search, size: 14, color: theme.fgMuted })),
    );
};

const search = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  return model.searching
    ? h.view
        .key('memory-search')
        .style(s.searchRow.view)
        .children(
          BlockAgentMemoryNotes.field(h, s.field.view)
            .prop('accessibilityLabel', 'Search notes')
            .prop('placeholder', 'Search notes')
            .prop('autoFocus', true)
            .prop('returnKeyType', 'search')
            .value(model.query)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAgentMemoryState.MemoryMessage.Queried({ value }),
            ),
        )
    : null;
};

/** One button for Save and Stop, so focus stays on it while the note is written. */
const suggestion = (h: H, model: MemoryModel, suggested: boolean) => {
  const saving = model.saving === 'live';
  if (!model.useHistory || (suggested && !saving)) {
    return null;
  }
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  const writing =
    model.tick <= BlockAgentMemoryData.LEAD ? "Reading today's chat" : 'Writing the note';
  const label = saving
    ? writing
    : `Save from today's chat: ${BlockAgentMemoryData.SUGGESTION.text}`;
  return Pressable(h, {
    onPress: saving
      ? BlockAgentMemoryState.MemoryMessage.Stopped()
      : BlockAgentMemoryState.MemoryMessage.SaveStarted(),
    props: { pressedStyle: { opacity: 0.7 } },
  })
    .key('suggestion')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', saving ? `${label}, Stop` : label)
    .style(s.suggestion.view)
    .children(
      icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
      saving
        ? h.text.style(s.suggestionText.text).children(label)
        : h.text
            .style(s.suggestionText.text)
            .children(
              h.text.style(s.suggestionStrong.text).children("Save from today's chat:"),
              ` ${BlockAgentMemoryData.SUGGESTION.text}`,
            ),
      saving &&
        h.view
          .style(s.suggestionStop.view)
          .children(
            InternalAgentKit.stopGlyph(h, theme.fg, 8),
            h.text.style(s.suggestionStop.text).children('Stop'),
          ),
    );
};

const list = (
  h: H,
  model: MemoryModel,
  visible: ReturnType<typeof BlockAgentMemoryData.visibleNotes>,
) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', 'Notes')
    .style({ ...s.list.view, ...(!model.useMemories && s.listOff.view) })
    .children(
      BlockAgentMemoryNotes.groups(h, model, visible, BlockAgentMemoryData.SUGGESTION.cat),
      visible.length === 0 &&
        model.saving !== 'live' &&
        h.text
          .style(s.empty.text)
          .children(model.notes.length === 0 ? 'Fern has no notes yet.' : 'No notes match.'),
      h.view
        .prop('accessibilityLiveRegion', 'polite')
        .style(s.status.view)
        .children(
          h.text.style(s.status.text).children(model.status),
          model.forgotten !== null &&
            button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: BlockAgentMemoryState.MemoryMessage.Restored(),
              label: 'Undo',
            })
              .key('memory-undo')
              .children(icon(h, { icon: Undo2, size: 14, color: theme.fg })),
        ),
    );
};

const adder = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  const empty = model.draft.trim() === '';
  const chosen = BlockAgentMemoryData.categoryOf(model.draftCat);
  return h.view.style(s.adder.view).children(
    BlockAgentMemoryNotes.field(h, { ...s.field.view, ...s.adderField.view })
      .prop('accessibilityLabel', 'A note for Fern to remember')
      .prop('placeholder', 'Add something for Fern to remember')
      .prop('returnKeyType', 'done')
      .prop('submitBehavior', 'submit')
      .value(model.draft)
      .on('input', ({ value }: { readonly value: string }) =>
        BlockAgentMemoryState.MemoryMessage.DraftTyped({ value }),
      )
      .on('submit', () => BlockAgentMemoryState.MemoryMessage.Added()),
    dropdownMenu(h, {
      key: 'memory-category',
      trigger: { label: chosen.add, variant: 'outline' },
      nodes: [
        MenuNodes.menuRadioGroup(
          {
            value: model.draftCat,
            onValueChange: (cat: string) =>
              BlockAgentMemoryState.MemoryMessage.DraftCategory({ cat }),
          },
          ...BlockAgentMemoryData.CATEGORIES.map((c) =>
            MenuNodes.menuRadioItem({ value: c.id, label: c.add }, c.add),
          ),
        ),
      ],
    }),
    button(h, {
      variant: 'primary',
      onPress: BlockAgentMemoryState.MemoryMessage.Added(),
      label: 'Add',
      disabled: empty,
    }).children(icon(h, { icon: Plus, size: 14, color: theme.onAccent })),
  );
};

const Control = Native.component({
  ...BlockAgentMemoryState.memorySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentMemoryState.memoryState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentMemory(h.reads.theme);
    const visible = BlockAgentMemoryData.visibleNotes(model.notes, model.filter, model.query);
    const used = model.useMemories
      ? Math.round((model.notes.length / BlockAgentMemoryData.CAPACITY) * 100)
      : 0;
    const suggested = model.notes.some((n) => n.text === BlockAgentMemoryData.SUGGESTION.text);
    return h.view
      .prop('accessibilityLabel', 'Assistant memory')
      .style({ ...kit.surface.view, ...s.surface.view })
      .children(
        header(h, model, used),
        toggles(h, model),
        filters(h, model),
        search(h, model),
        suggestion(h, model, suggested),
        list(h, model, visible),
        adder(h, model),
      );
  },
});

/**
 * What Fern remembers: notes in four categories to filter, search, edit, forget
 * with Undo, or add, two switches for what Fern may use, and a suggested note
 * that is written word by word from an Effect stream until Stop.
 */
export function agentMemory<M>(h: ThemedH<M>, options: AgentMemoryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultMemoryWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
