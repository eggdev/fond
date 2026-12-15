import * as Native from '@effect/ui-native/Native';
import { app } from '@repo/design-system/fixtures/agent-apps';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentGalleryData from '@repo/design-system/ui/block-agent-gallery-data';
import type { Agent } from '@repo/design-system/ui/block-agent-gallery-data';
import { defaultGalleryBeatMs } from '@repo/design-system/ui/block-agent-gallery-options';
import type { AgentGalleryOptions } from '@repo/design-system/ui/block-agent-gallery-options';
import * as BlockAgentGalleryState from '@repo/design-system/ui/block-agent-gallery-state';
import type { GalleryModel } from '@repo/design-system/ui/block-agent-gallery-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAgentGalleryPanels from '@repo/design-system/ui/native/internal/block-agent-gallery-panels';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentGallery } from '@repo/design-system/ui/native/styles/block-agent-gallery';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Download, Star } from 'lucide';

type H = ThemedH<typeof BlockAgentGalleryState.GalleryMessage.Type>;
type Model = GalleryModel;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const panel = (h: H, model: Model, a: Agent) => {
  const { preview, flow } = model;
  if (preview?.id === a.id) {
    return BlockAgentGalleryPanels.previewPanel(h, a, preview);
  }
  if (flow?.id !== a.id) {
    return null;
  }
  return flow.step === 'where'
    ? BlockAgentGalleryPanels.wherePanel(h, a, flow)
    : BlockAgentGalleryPanels.allowPanel(h, a, flow);
};

const actions = (h: H, model: Model, a: Agent) => {
  const s = blockAgentGallery(h.reads.theme);
  const where = model.installed[String(a.id)];
  return h.view.style(s.actions.view).children(
    InternalAgentKit.textButton(h, {
      variant: 'ghost',
      onPress: BlockAgentGalleryState.GalleryMessage.Preview({ id: a.id }),
      label: `Preview ${a.name}`,
      text: 'Preview',
    }).key(`preview-${a.id}`),
    where === undefined
      ? InternalAgentKit.textButton(h, {
          variant: 'outline',
          onPress: BlockAgentGalleryState.GalleryMessage.Install({ id: a.id }),
          label: `Install ${a.name}`,
          text: 'Install',
        }).key(`install-${a.id}`)
      : InternalAgentKit.textButton(h, {
          variant: 'outline',
          onPress: BlockAgentGalleryState.GalleryMessage.Remove({ id: a.id }),
          label: `Installed in ${BlockAgentGalleryData.whereName(where)}. Remove ${a.name}`,
          text: 'Installed',
          icon: Check,
          iconColor: AgentKit.toneColors.green.solid,
        }).key(`installed-${a.id}`),
  );
};

const stat = (h: H, label: string, glyph: typeof Star, color: string, text: string) => {
  const s = blockAgentGallery(h.reads.theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', label)
    .style(s.stat.view)
    .children(icon(h, { icon: glyph, size: 14, color }), h.text.style(s.stats.text).children(text));
};

const card = (h: H, model: Model, a: Agent) => {
  const s = blockAgentGallery(h.reads.theme);
  const open = panel(h, model, a);
  const installed = model.installed[String(a.id)] === undefined ? 0 : 1;
  return h.view
    .key(`agent-${a.id}`)
    .style(s.card.view)
    .children(
      h.view
        .style(s.cardTop.view)
        .children(
          h.view
            .style(s.tiles.view)
            .children(
              a.apps.map((id) => InternalAgentKit.appTile(h, app(id), 5).key(`tile-${a.id}-${id}`)),
            ),
          h.text.style(s.model.text).children(a.model),
        ),
      h.text
        .prop('accessibilityRole', 'header')
        .style({ ...s.name.view, ...s.name.text })
        .children(a.name),
      h.text.style({ ...s.desc.view, ...s.desc.text }).children(a.desc),
      open ??
        h.view
          .style(s.foot.view)
          .children(
            h.view
              .style(s.stats.view)
              .children(
                stat(h, 'Rated', Star, AgentKit.toneColors.pink.solid, a.rating.toFixed(1)),
                stat(
                  h,
                  'Installs',
                  Download,
                  h.reads.theme.fgMuted,
                  BlockAgentGalleryData.installsText(a.installs + installed),
                ),
              ),
            actions(h, model, a),
          ),
    );
};

const search = (h: H, model: Model) => {
  const s = blockAgentGallery(h.reads.theme);
  const tf = textField(h.reads.theme);
  return h.input
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .prop('accessibilityLabel', 'Search agents or apps')
    .prop('placeholder', 'Search agents or apps')
    .prop('returnKeyType', 'search')
    .prop('autoCorrect', false)
    .prop('autoCapitalize', 'none')
    .style({
      ...tf.field.view,
      ...tf.field.text,
      ...tf.regular.view,
      ...s.search.view,
      ...s.search.text,
    })
    .value(model.query)
    .on('input', ({ value }: { readonly value: string }) =>
      BlockAgentGalleryState.GalleryMessage.Query({ value }),
    );
};

const top = (h: H, model: Model, searched: ReadonlyArray<Agent>) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentGallery(h.reads.theme);
  const count = (team: string) => BlockAgentGalleryData.inTeam(searched, team).length;
  return h.view.style(s.top.view).children(
    h.view
      .style(s.topRow.view)
      .children(
        h.view
          .style(kit.headerText.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(kit.title.text)
              .children('Agent templates'),
            h.text
              .style(kit.sub.text)
              .children('Ready-made agents that work in the tools your clinic already uses.'),
          ),
        search(h, model),
      ),
    h.view.style(s.tabsWrap.view).children(
      InternalAgentKit.pillTabs(h, {
        key: 'gallery-teams',
        label: 'Team',
        value: model.tab,
        tabs: [
          { value: 'all', label: 'All', count: count('all') },
          ...BlockAgentGalleryData.TEAMS.map((t) => ({ value: t, label: t, count: count(t) })),
        ],
        onChange: (v) => BlockAgentGalleryState.GalleryMessage.Tab({ value: v }),
        tall: true,
      }),
    ),
  );
};

const empty = (h: H, model: Model) => {
  const s = blockAgentGallery(h.reads.theme);
  return h.view.style(s.empty.view).children(
    h.text
      .style(s.emptyText.text)
      .children(
        model.query.trim() === ''
          ? 'No agent in this team yet.'
          : `No agent matches "${model.query.trim()}".`,
      ),
    InternalAgentKit.textButton(h, {
      variant: 'outline',
      onPress: BlockAgentGalleryState.GalleryMessage.ClearFilters(),
      label: 'Clear search and team',
    }),
  );
};

const Control = Native.component({
  ...BlockAgentGalleryState.gallerySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentGalleryState.galleryState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentGallery(h.reads.theme);
    const searched = BlockAgentGalleryData.searchAgents(model.query);
    const shown = BlockAgentGalleryData.inTeam(searched, model.tab);
    return h.view
      .prop('accessibilityLabel', 'Agent gallery')
      .style(kit.surface.view)
      .children(
        top(h, model, searched),
        h.view.style(s.body.view).children(
          shown.length === 0
            ? empty(h, model)
            : h.view
                .prop('accessibilityLabel', 'Agents')
                .style(s.grid.view)
                .children(shown.map((a) => card(h, model, a))),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style(s.allowCount.text)
            .children(`${plural(shown.length, 'agent')}. ${model.note}`),
        ),
      );
  },
});

/**
 * Search ready-made agents by team, preview a sample run and install one in two
 * steps: where, then which apps it may use. Nothing is installed for real. A
 * sample run, an Allow and an install each take a few Effect sleeps, and Back or
 * Cancel ends the open panel at once.
 */
export function agentGallery<M>(h: ThemedH<M>, options: AgentGalleryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultGalleryBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
