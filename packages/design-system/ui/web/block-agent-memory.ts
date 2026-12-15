import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentMemoryData from '@repo/design-system/ui/block-agent-memory-data';
import { defaultMemoryWordMs } from '@repo/design-system/ui/block-agent-memory-options';
import type { AgentMemoryOptions } from '@repo/design-system/ui/block-agent-memory-options';
import * as BlockAgentMemoryState from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentMemory as styles } from '@repo/design-system/ui/styles/block-agent-memory';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import * as BlockAgentMemoryNotes from '@repo/design-system/ui/web/internal/block-agent-memory-notes';
import { blockAgentMemoryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-memory.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { Html } from 'effect/ui/html';
import { ChevronDown, Plus, Search, Sparkles, Undo2, X } from 'lucide';

type H = Html.H<typeof BlockAgentMemoryState.MemoryMessage.Type>;
type Model = MemoryModel;

const header = (h: H, model: Model, used: number) =>
  h.header.class(InternalAgentKit.css(styles.header)).children(
    h.div
      .class(InternalAgentKit.css(kit.headerText))
      .children(
        h.h2
          .class(InternalAgentKit.css(kit.title, styles.title, web.title))
          .children('What Fern remembers'),
        h.p
          .class(InternalAgentKit.css(kit.sub))
          .children('Notes Fern keeps about you between chats.'),
      ),
    h.div.class(InternalAgentKit.css(styles.gauge)).children(
      h.div.class(InternalAgentKit.css(styles.gaugeRow)).children(
        h.span.class(InternalAgentKit.css(styles.gaugeLabel)).children('Memory used'),
        rollingNumber(h, {
          key: 'memory-used',
          text: `${used}%`,
          className: InternalAgentKit.css(styles.gaugeValue),
        }),
      ),
      h.div
        .attr('aria-hidden', 'true')
        .class(InternalAgentKit.css(styles.meter))
        .children(
          BlockAgentMemoryData.CATEGORIES.filter(
            (c) => BlockAgentMemoryData.countOf(model.notes, c.id) > 0,
          ).map((c) =>
            h.span
              .key(`meter-${c.id}`)
              .class(InternalAgentKit.css(styles.bar, web.bar, !model.useMemories && styles.barOff))
              .style({
                width: `${BlockAgentMemoryData.countOf(model.notes, c.id) * 9}px`,
                backgroundColor: AgentKit.toneColors[c.tone].solid,
              }),
          ),
        ),
      h.ul
        .attr('aria-label', 'Categories')
        .class(InternalAgentKit.css(styles.legend))
        .children(
          BlockAgentMemoryData.CATEGORIES.map((c) =>
            h.li
              .key(`legend-${c.id}`)
              .class(InternalAgentKit.css(styles.legendItem))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(InternalAgentKit.css(kit.dot, kit.dot15))
                  .style({ backgroundColor: AgentKit.toneColors[c.tone].solid }),
                c.id,
              ),
          ),
        ),
    ),
  );

const toggles = (h: H, model: Model) =>
  h.div.class(InternalAgentKit.css(styles.toggles)).children(
    h.label.class(InternalAgentKit.css(styles.toggle, web.toggle)).children(
      'Use saved memories',
      switchControl(h, {
        key: 'memory-saved',
        checked: model.useMemories,
        onCheckedChange: (on) => BlockAgentMemoryState.MemoryMessage.UseMemories({ on }),
        attrs: { 'aria-label': 'Use saved memories' },
      }),
    ),
    h.label.class(InternalAgentKit.css(styles.toggle, web.toggle)).children(
      'Use chat history',
      switchControl(h, {
        key: 'memory-history',
        checked: model.useHistory,
        onCheckedChange: (on) => BlockAgentMemoryState.MemoryMessage.UseHistory({ on }),
        attrs: { 'aria-label': 'Use chat history' },
      }),
    ),
  );

const filterButton = (h: H, model: Model, id: string) => {
  const on = model.filter === id;
  const cat = id === 'All' ? null : BlockAgentMemoryData.categoryOf(id);
  return h.button
    .key(`filter-${id}`)
    .attr('type', 'button')
    .attr('aria-pressed', on ? 'true' : 'false')
    .class(
      InternalAgentKit.css(styles.filter, web.press, on && styles.filterOn, on && web.filterOn),
    )
    .on('click', BlockAgentMemoryState.MemoryMessage.Filtered({ cat: id }))
    .children(
      cat !== null &&
        h.span
          .attr('aria-hidden', 'true')
          .class(InternalAgentKit.css(kit.dot, kit.dot15))
          .style({ backgroundColor: AgentKit.toneColors[cat.tone].solid }),
      id,
      h.span
        .class(InternalAgentKit.css(styles.filterCount))
        .children(String(BlockAgentMemoryData.countOf(model.notes, id))),
    );
};

const filters = (h: H, model: Model) =>
  h.div
    .attr('role', 'group')
    .attr('aria-label', 'Filter notes')
    .class(InternalAgentKit.css(styles.filters))
    .children(
      ['All', ...BlockAgentMemoryData.CATEGORIES.map((c) => c.id)].map((id) =>
        filterButton(h, model, id),
      ),
      InternalAgentKit.agentButton(h, {
        variant: 'ghost',
        height: 8,
        pad: 3,
        extra: [styles.searchToggle, web.medium],
      })
        .key('memory-search-toggle')
        .attr('aria-expanded', model.searching ? 'true' : 'false')
        .on('click', BlockAgentMemoryState.MemoryMessage.SearchToggled())
        .children(
          icon(h, { icon: model.searching ? X : Search, size: 14 }),
          model.searching ? 'Close search' : 'Search',
        ),
    );

const search = (h: H, model: Model) =>
  model.searching
    ? h.div
        .key('memory-search')
        .class(InternalAgentKit.css(styles.searchRow))
        .children(
          BlockAgentMemoryNotes.field(h, styles.field)
            .attr('aria-label', 'Search notes')
            .attr('placeholder', 'Search notes')
            .attr('autocomplete', 'off')
            .value(model.query)
            .onMount(FocusOnMount({}))
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAgentMemoryState.MemoryMessage.Queried({ value }),
            )
            .on(
              'keydown',
              ({ key }: { readonly key: string }) =>
                key === 'Escape' ? BlockAgentMemoryState.MemoryMessage.SearchToggled() : undefined,
              { preventDefault: true },
            ),
        )
    : null;

/** One button for Save and Stop, so focus stays on it while the note is written. */
const suggestion = (h: H, model: Model, suggested: boolean) => {
  const saving = model.saving === 'live';
  if (!model.useHistory || (suggested && !saving)) {
    return null;
  }
  return h.button
    .key('suggestion')
    .attr('type', 'button')
    .attr('title', saving ? 'Stop (Escape)' : undefined)
    .class(InternalAgentKit.css(styles.suggestion, web.press))
    .on(
      'click',
      saving
        ? BlockAgentMemoryState.MemoryMessage.Stopped()
        : BlockAgentMemoryState.MemoryMessage.SaveStarted(),
    )
    .children(
      icon(h, {
        icon: Sparkles,
        size: 14,
        color: 'var(--accent)',
        className: InternalAgentKit.css(kitWeb.noShrink),
      }),
      saving
        ? h.span
            .class(InternalAgentKit.css(styles.suggestionText, kitWeb.truncate))
            .children(
              model.tick <= BlockAgentMemoryData.LEAD ? "Reading today's chat" : 'Writing the note',
            )
        : h.span
            .class(InternalAgentKit.css(styles.suggestionText, kitWeb.truncate))
            .children(
              h.strong
                .class(InternalAgentKit.css(styles.suggestionStrong))
                .children("Save from today's chat:"),
              ` ${BlockAgentMemoryData.SUGGESTION.text}`,
            ),
      saving &&
        h.span
          .class(InternalAgentKit.css(styles.suggestionStop))
          .children(InternalAgentKit.stopGlyph(h, 8), 'Stop'),
    );
};

const list = (h: H, model: Model, visible: ReturnType<typeof BlockAgentMemoryData.visibleNotes>) =>
  h.div
    .attr('role', 'region')
    .attr('aria-label', 'Notes')
    .attr('tabindex', '0')
    .class(InternalAgentKit.css(styles.list, web.list, !model.useMemories && styles.listOff))
    .children(
      BlockAgentMemoryNotes.groups(h, model, visible, BlockAgentMemoryData.SUGGESTION.cat),
      visible.length === 0 &&
        model.saving !== 'live' &&
        h.p
          .class(InternalAgentKit.css(styles.empty))
          .children(model.notes.length === 0 ? 'Fern has no notes yet.' : 'No notes match.'),
      h.div
        .attr('role', 'status')
        .class(InternalAgentKit.css(styles.status))
        .children(
          model.status,
          model.forgotten !== null &&
            InternalAgentKit.agentButton(h, {
              variant: 'ghost',
              height: 7,
              pad: 2,
              ink: true,
              extra: [web.small],
            })
              .key('memory-undo')
              .on('click', BlockAgentMemoryState.MemoryMessage.Restored())
              .children(icon(h, { icon: Undo2, size: 14 }), 'Undo'),
        ),
    );

const adder = (h: H, model: Model) => {
  const empty = model.draft.trim() === '';
  const chosen = BlockAgentMemoryData.categoryOf(model.draftCat);
  return h.form
    .attr('aria-label', 'Add a note')
    .class(InternalAgentKit.css(styles.adder))
    .on('submit', BlockAgentMemoryState.MemoryMessage.Added(), { preventDefault: true })
    .children(
      BlockAgentMemoryNotes.field(h, styles.field, styles.adderField)
        .attr('aria-label', 'A note for Fern to remember')
        .attr('placeholder', 'Add something for Fern to remember')
        .attr('autocomplete', 'off')
        .value(model.draft)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentMemoryState.MemoryMessage.DraftTyped({ value }),
        ),
      dropdownMenu(h, {
        key: 'memory-category',
        align: 'end',
        className: InternalAgentKit.css(web.menu),
        trigger: InternalAgentKit.agentButton(h, {
          variant: 'outline',
          height: 10,
          pad: 3,
          ink: true,
          extra: [styles.category, web.normal],
        })
          .attr('aria-label', `Category: ${chosen.add}`)
          .children(chosen.add, icon(h, { icon: ChevronDown, size: 16, color: 'var(--fg-muted)' })),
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
      InternalAgentKit.agentButton(h, { variant: 'primary', height: 10, pad: 4, disabled: empty })
        .attr('type', 'submit')
        .attr('disabled', empty ? '' : undefined)
        .children(icon(h, { icon: Plus, size: 14 }), 'Add'),
    );
};

const Control = Html.component(BlockAgentMemoryState.memorySpec).make({
  ...BlockAgentMemoryState.memoryState,
  view: (h, model) => {
    const saving = model.saving === 'live';
    const visible = BlockAgentMemoryData.visibleNotes(model.notes, model.filter, model.query);
    const used = model.useMemories
      ? Math.round((model.notes.length / BlockAgentMemoryData.CAPACITY) * 100)
      : 0;
    const suggested = model.notes.some((n) => n.text === BlockAgentMemoryData.SUGGESTION.text);
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && saving ? BlockAgentMemoryState.MemoryMessage.Stopped() : undefined;

    return h.section
      .attr('aria-label', 'Assistant memory')
      .class(InternalAgentKit.css(kit.surface, styles.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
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
 * that is written word by word from an Effect stream until Stop or Escape.
 */
export function agentMemory<M>(h: Html.H<M>, options: AgentMemoryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultMemoryWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
