import { app } from '@repo/design-system/fixtures/agent-apps';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentGalleryData from '@repo/design-system/ui/block-agent-gallery-data';
import type { Agent } from '@repo/design-system/ui/block-agent-gallery-data';
import { defaultGalleryBeatMs } from '@repo/design-system/ui/block-agent-gallery-options';
import type { AgentGalleryOptions } from '@repo/design-system/ui/block-agent-gallery-options';
import * as BlockAgentGalleryState from '@repo/design-system/ui/block-agent-gallery-state';
import type { GalleryModel } from '@repo/design-system/ui/block-agent-gallery-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentGallery as styles } from '@repo/design-system/ui/styles/block-agent-gallery';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { FocusMover } from '@repo/design-system/ui/web/internal/block-agent-gallery-focus';
import * as BlockAgentGalleryPanels from '@repo/design-system/ui/web/internal/block-agent-gallery-panels';
import { blockAgentGalleryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-gallery.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, Download, Star } from 'lucide';

type H = Html.H<typeof BlockAgentGalleryState.GalleryMessage.Type>;
type Model = GalleryModel;
type Escape = (e: {
  readonly key: string;
}) => typeof BlockAgentGalleryState.GalleryMessage.Type | undefined;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const panel = (h: H, model: Model, a: Agent, escape: Escape) => {
  const { preview, flow } = model;
  if (preview?.id === a.id) {
    return BlockAgentGalleryPanels.previewPanel(h, a, preview, escape);
  }
  if (flow?.id !== a.id) {
    return null;
  }
  return flow.step === 'where'
    ? BlockAgentGalleryPanels.wherePanel(h, a, flow, escape)
    : BlockAgentGalleryPanels.allowPanel(h, a, flow, escape);
};

const actions = (h: H, model: Model, a: Agent) => {
  const where = model.installed[String(a.id)];
  return h.div.class(InternalAgentKit.css(styles.actions)).children(
    InternalAgentKit.agentButton(h, { variant: 'ghost', height: 9, pad: 3, ink: true })
      .key(`preview-${a.id}`)
      .attr('data-focus', `preview-${a.id}`)
      .attr('aria-label', `Preview ${a.name}`)
      .on('click', BlockAgentGalleryState.GalleryMessage.Preview({ id: a.id }))
      .children('Preview'),
    where === undefined
      ? InternalAgentKit.agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
          .key(`install-${a.id}`)
          .attr('data-focus', `install-${a.id}`)
          .attr('aria-label', `Install ${a.name}`)
          .on('click', BlockAgentGalleryState.GalleryMessage.Install({ id: a.id }))
          .children('Install')
      : InternalAgentKit.agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
          .key(`installed-${a.id}`)
          .attr('data-focus', `install-${a.id}`)
          .attr(
            'aria-label',
            `Installed in ${BlockAgentGalleryData.whereName(where)}. Remove ${a.name}`,
          )
          .attr(
            'title',
            `Installed in ${BlockAgentGalleryData.whereName(where)}. Select to remove.`,
          )
          .on('click', BlockAgentGalleryState.GalleryMessage.Remove({ id: a.id }))
          .children(
            icon(h, { icon: Check, size: 16, color: AgentKit.toneColors.green.solid }),
            'Installed',
          ),
  );
};

const card = (h: H, model: Model, a: Agent, escape: Escape) => {
  const open = panel(h, model, a, escape);
  const installed = model.installed[String(a.id)] === undefined ? 0 : 1;
  return h.li
    .key(`agent-${a.id}`)
    .class(InternalAgentKit.css(styles.card))
    .children(
      h.div.class(InternalAgentKit.css(styles.cardTop)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(InternalAgentKit.css(styles.tiles))
          .children(
            a.apps.map((id, i) =>
              InternalAgentKit.appTile(h, app(id), 5, false, true)
                .key(`tile-${a.id}-${id}`)
                .class(
                  InternalAgentKit.css(
                    kit.tile,
                    kit.tile5,
                    i < a.apps.length - 1 && styles.overlap,
                  ),
                ),
            ),
          ),
        h.span.class(InternalAgentKit.css(styles.model)).children(a.model),
      ),
      h.h3.class(InternalAgentKit.css(styles.name)).children(a.name),
      h.p.class(InternalAgentKit.css(styles.desc)).children(a.desc),
      open ??
        h.div
          .class(InternalAgentKit.css(styles.foot))
          .children(
            h.p
              .class(InternalAgentKit.css(styles.stats, web.tabular))
              .children(
                h.span.class(InternalAgentKit.srOnly).children('Rated'),
                h.span
                  .class(InternalAgentKit.css(styles.stat))
                  .children(
                    icon(h, { icon: Star, size: 14, color: AgentKit.toneColors.pink.solid }),
                    a.rating.toFixed(1),
                  ),
                h.span
                  .class(InternalAgentKit.css(styles.stat))
                  .children(
                    icon(h, { icon: Download, size: 14 }),
                    BlockAgentGalleryData.installsText(a.installs + installed),
                  ),
                h.span.class(InternalAgentKit.srOnly).children('installs'),
              ),
            actions(h, model, a),
          ),
    );
};

const top = (h: H, model: Model, searched: ReadonlyArray<Agent>, escape: Escape) => {
  const count = (team: string) => BlockAgentGalleryData.inTeam(searched, team).length;
  const onEscape = (key: string) =>
    model.query === ''
      ? escape({ key })
      : BlockAgentGalleryState.GalleryMessage.Query({ value: '' });
  return h.div.class(InternalAgentKit.css(styles.top)).children(
    h.div.class(InternalAgentKit.css(styles.topRow)).children(
      h.div
        .class(InternalAgentKit.css(kit.headerText))
        .children(
          h.h2.class(InternalAgentKit.css(kit.title, kitWeb.title)).children('Agent templates'),
          h.p
            .class(InternalAgentKit.css(kit.sub))
            .children('Ready-made agents that work in the tools your clinic already uses.'),
        ),
      h.input
        .class(stylex.props(textField.field, styles.search, web.search).className ?? '')
        .attr('type', 'search')
        .attr('aria-label', 'Search agents or apps')
        .attr('placeholder', 'Search agents or apps')
        .attr('autocomplete', 'off')
        .value(model.query)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentGalleryState.GalleryMessage.Query({ value }),
        )
        .on(
          'keydown',
          ({ key }: { readonly key: string }) => (key === 'Escape' ? onEscape(key) : undefined),
          { preventDefault: false },
        ),
    ),
    h.div.class(InternalAgentKit.css(styles.tabsWrap)).children(
      InternalAgentKit.pillTabs(h, {
        key: 'gallery-teams',
        label: 'Team',
        value: model.tab,
        tabs: [
          { value: 'all', label: 'All', count: count('all') },
          ...BlockAgentGalleryData.TEAMS.map((t) => ({ value: t, label: t, count: count(t) })),
        ],
        onChange: (v) => BlockAgentGalleryState.GalleryMessage.Tab({ value: v }),
        bar: styles.tabsBar,
        pill: [kit.pillTall, styles.tabsPill],
      }),
    ),
  );
};

const body = (h: H, model: Model, shown: ReadonlyArray<Agent>, escape: Escape) =>
  h.div
    .class(InternalAgentKit.css(styles.body))
    .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
    .children(
      shown.length === 0
        ? h.div.class(InternalAgentKit.css(styles.empty)).children(
            h.p
              .class(InternalAgentKit.css(styles.emptyText))
              .children(
                model.query.trim() === ''
                  ? 'No agent in this team yet.'
                  : `No agent matches "${model.query.trim()}".`,
              ),
            InternalAgentKit.agentButton(h, {
              variant: 'outline',
              height: 9,
              pad: 3.5,
              ink: true,
            })
              .on('click', BlockAgentGalleryState.GalleryMessage.ClearFilters())
              .children('Clear search and team'),
          )
        : h.ul
            .attr('aria-label', 'Agents')
            .class(InternalAgentKit.css(styles.grid, web.grid))
            .children(shown.map((a) => card(h, model, a, escape))),
    );

const Control = Html.component(BlockAgentGalleryState.gallerySpec).make({
  ...BlockAgentGalleryState.galleryState,
  view: (h, model) => {
    const searched = BlockAgentGalleryData.searchAgents(model.query);
    const shown = BlockAgentGalleryData.inTeam(searched, model.tab);
    const open = model.preview !== null || model.flow !== null;
    const escape: Escape = ({ key }) =>
      key === 'Escape' && open ? BlockAgentGalleryState.GalleryMessage.Close() : undefined;
    return h.section
      .attr('aria-label', 'Agent gallery')
      .class(InternalAgentKit.css(kit.surface, web.container), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        top(h, model, searched, escape),
        body(h, model, shown, escape),
        h.p
          .attr('role', 'status')
          .class(InternalAgentKit.srOnly)
          .children(`${plural(shown.length, 'agent')}. ${model.note}`),
      );
  },
});

/**
 * Search ready-made agents by team, preview a sample run and install one in two
 * steps: where, then which apps it may use. Nothing is installed for real. A
 * sample run, an Allow and an install each take a few Effect sleeps, and Back,
 * Cancel or Escape ends the open panel at once.
 */
export function agentGallery<M>(h: Html.H<M>, options: AgentGalleryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultGalleryBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
