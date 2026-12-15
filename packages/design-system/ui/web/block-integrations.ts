import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { IntegrationTool } from '@repo/design-system/ui/block-integrations-data';
import type { BlockIntegrationsOptions } from '@repo/design-system/ui/block-integrations-options';
import * as BlockIntegrationsState from '@repo/design-system/ui/block-integrations-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockIntegrationsWeb as web } from '@repo/design-system/ui/web/internal/block-integrations.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, LoaderCircle, Search, Settings, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockIntegrationsState.blockIntegrationsSpec).make({
  ...BlockIntegrationsState.blockIntegrationsState,
  view: (h, model) => {
    const { q, counts, shown } = BlockIntegrationsState.blockIntegrationsView(model);

    const filters = h.div
      .attr('role', 'radiogroup')
      .attr('aria-label', 'Filter tools')
      .class(css(web.filters))
      .children(
        counts.map(([value, label, count]) => {
          const active = model.filter === value;
          return h.label
            .key(`integrations-filter-${value}`)
            .class(css(web.filterPill, active && web.filterPillActive, blockChromeWeb.hoverInk))
            .children(
              h.input
                .attr('type', 'radio')
                .attr('name', 'integrations-filter')
                .attr('value', value)
                .class(css(blockChromeWeb.srOnly))
                .checked(active)
                .on('change', () =>
                  BlockIntegrationsState.BlockIntegrationsMessage.Filtered({ value }),
                ),
              label,
              rollingNumber(h, {
                key: `integrations-count-${value}`,
                text: String(count),
                className: css(web.filterCount),
              }),
            );
        }),
      );

    const row = (t: IntegrationTool) => {
      const s = model.state[t.id];
      if (s === undefined) {
        return '';
      }
      const tone = BlockColors.hueColors[t.hue];
      const panel = `integrations-panel-${t.id}`;
      return h.li
        .key(t.id)
        .class(css(web.row))
        .children(
          h.div.class(css(web.rowTop)).children(
            h.div.class(css(web.rowLead)).children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.tile))
                .style({
                  borderColor: BlockColors.withAlpha(tone.fill, 0.2),
                  backgroundColor: BlockColors.withAlpha(tone.fill, 0.1),
                  color: tone.ink,
                })
                .children(icon(h, { icon: t.icon, size: 16 })),
              h.div
                .class(css(web.rowText))
                .children(
                  h.span
                    .class(css(web.rowTitleLine))
                    .children(
                      h.span.class(css(web.rowName)).children(t.name),
                      h.span.class(css(web.rowCategory)).children(t.category),
                    ),
                  h.span.class(css(web.rowNote)).children(t.note),
                ),
            ),
            s.connected
              ? h.div.class(css(web.rowActions)).children(
                  h.span
                    .class(css(web.connectedPill))
                    .children(icon(h, { icon: CircleCheck, size: 12 }), 'Connected'),
                  button(h, {
                    variant: 'outline',
                    onPress: BlockIntegrationsState.BlockIntegrationsMessage.Configure({
                      id: t.id,
                    }),
                  })
                    .attr('aria-label', `Configure ${t.name}, connected`)
                    .attr('aria-expanded', s.open ? 'true' : 'false')
                    .attr('aria-controls', panel)
                    .children(icon(h, { icon: Settings, size: 14 }), 'Configure'),
                )
              : button(h, {
                  disabled: s.pending,
                  onPress: BlockIntegrationsState.BlockIntegrationsMessage.Connect({ id: t.id }),
                })
                  .attr('aria-label', s.pending ? `Connecting ${t.name}` : `Connect ${t.name}`)
                  .children(
                    s.pending ? icon(h, { icon: LoaderCircle, size: 14 }) : '',
                    s.pending ? 'Connecting' : 'Connect',
                  ),
          ),
          s.connected && s.open
            ? h.div
                .attr('id', panel)
                .class(css(web.settingsPanel))
                .children(
                  h.label
                    .attr('for', `integrations-setting-${t.id}`)
                    .class(css(web.settingLabel))
                    .children(
                      switchControl(h, {
                        key: `integrations-setting-${t.id}`,
                        id: `integrations-setting-${t.id}`,
                        checked: s.setting,
                        onCheckedChange: (on) =>
                          BlockIntegrationsState.BlockIntegrationsMessage.Switched({
                            id: t.id,
                            on,
                          }),
                      }),
                      t.setting,
                    ),
                  button(h, {
                    variant: 'ghost',
                    onPress: BlockIntegrationsState.BlockIntegrationsMessage.Disconnect({
                      id: t.id,
                    }),
                    label: 'Disconnect',
                  }).attr('aria-label', `Disconnect ${t.name}`),
                )
            : '',
        );
    };

    const search = h.div.class(css(web.searchWrap)).children(
      h.span.class(css(web.searchIcon)).children(icon(h, { icon: Search, size: 14 })),
      input(h, { className: css(web.searchInput) })
        .attr('type', 'text')
        .attr('aria-label', 'Search tools')
        .attr('placeholder', 'Search tools')
        .attr('autocomplete', 'off')
        .value(model.query)
        .on('input', ({ value }) =>
          BlockIntegrationsState.BlockIntegrationsMessage.Searched({ value }),
        )
        .on('keydown', ({ key }) => {
          let msg: typeof BlockIntegrationsState.BlockIntegrationsMessage.Type | undefined;
          if (key === 'Escape' && model.query !== '') {
            msg = BlockIntegrationsState.BlockIntegrationsMessage.Cleared();
          }
          return msg;
        }),
      model.query === ''
        ? ''
        : h.button
            .attr('type', 'button')
            .attr('aria-label', 'Clear search')
            .class(css(web.clearBtn, blockChromeWeb.hoverFill))
            .on('click', BlockIntegrationsState.BlockIntegrationsMessage.Cleared())
            .children(icon(h, { icon: X, size: 14 })),
    );

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-label', 'Integrations')
      .children(
        h.div
          .class(css(web.top))
          .children(
            h.div
              .class(css(web.headerRow))
              .children(
                h.div.children(
                  h.h2.class(css(web.title)).children('Integrations'),
                  h.p
                    .class(css(web.subtitle))
                    .children(
                      'Connect the tools your clinics already use. Bookings flow to them on their own.',
                    ),
                ),
                search,
              ),
            filters,
          ),
        shown.length === 0
          ? h.p
              .class(css(web.empty))
              .children(
                q === ''
                  ? 'No tool is in this group yet.'
                  : `No tool here matches “${model.query.trim()}”.`,
              )
          : h.ul.attr('aria-label', 'Tools').class(css(web.list)).children(shown.map(row)),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

/**
 * Integrations catalog: search tools, filter by category or connection status,
 * connect asynchronously, toggle per-tool settings and disconnect.
 */
export function blockIntegrations<M>(h: Html.H<M>, options: BlockIntegrationsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
