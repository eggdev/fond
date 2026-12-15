import type { BlockSemanticZoomOptions } from '@repo/design-system/ui/block-semantic-zoom-options';
import * as BlockSemanticZoomState from '@repo/design-system/ui/block-semantic-zoom-state';
import * as BlockSemanticZoomWorld from '@repo/design-system/ui/block-semantic-zoom-world';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { SemanticZoomCamera } from '@repo/design-system/ui/web/internal/block-semantic-zoom-camera';
import * as BlockSemanticZoomRegistry from '@repo/design-system/ui/web/internal/block-semantic-zoom-registry';
import * as BlockSemanticZoomSvg from '@repo/design-system/ui/web/internal/block-semantic-zoom-svg';
import { blockSemanticZoomWeb as web } from '@repo/design-system/ui/web/internal/block-semantic-zoom.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronRight, Minus, Play, Plus, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockSemanticZoomState.blockSemanticZoomSpec).make({
  ...BlockSemanticZoomState.blockSemanticZoomState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockSemanticZoomState.blockSemanticZoomView(p);
    const { labels: words } = v;
    const w = v.world;
    const TITLE = h.id('semantic-zoom-title');
    const STATUS = h.id('semantic-zoom-status');
    const worldId = h.id('semantic-zoom-world');
    BlockSemanticZoomRegistry.setSemanticWorld(worldId, w);
    const info = v.describe(model.selected);
    const crumbs = w.pathTo(model.focus);
    const { teamEls, projectEls, taskEls } = BlockSemanticZoomSvg.renderSemanticZoomSvgNodes(
      h,
      w,
      model.selected,
      v.rightText,
    );

    const crumbEls: View.Content<typeof BlockSemanticZoomState.BlockSemanticZoomMessage.Type>[] =
      [];
    for (const [i, n] of crumbs.entries()) {
      const last = i === crumbs.length - 1;
      if (i > 0) {
        crumbEls.push(
          h.span
            .key(`sep-${n.id}`)
            .attr('aria-hidden', 'true')
            .class(css(web.crumbSep))
            .children(icon(h, { icon: ChevronRight, size: 14 })),
        );
      }
      crumbEls.push(
        h.button
          .key(`crumb-${n.id}`)
          .attr('type', 'button')
          .attr('data-cmd', 'go')
          .attr('data-id', n.id)
          .attr('aria-current', last ? 'location' : undefined)
          .class(
            css(
              blockChrome.button,
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChromeWeb.hoverFill,
              web.crumbBtn,
              last && web.crumbBtnLast,
            ),
          )
          .on('click', BlockSemanticZoomState.BlockSemanticZoomMessage.FlyInto({ id: n.id }))
          .children(n.name),
      );
    }

    const outline = (
      id: string,
    ): View.Content<typeof BlockSemanticZoomState.BlockSemanticZoomMessage.Type> => {
      const n = w.mapNode(id);
      let label = n.name;
      if (n.kind === 'team') {
        label = `${n.name}, ${BlockSemanticZoomWorld.mapPercent(n)}% done`;
      } else if (n.kind === 'task' && n.task) {
        label = `${n.name}, ${n.task.status}`;
      }
      return h.li
        .key(id)
        .children(label, n.children.length > 0 && h.ul.children(n.children.map(outline)));
    };

    const stat = (label: string, value: string | number) =>
      h.div
        .key(label)
        .class(css(web.statRow))
        .children(
          h.dt.class(css(web.statTerm)).children(label),
          h.dd.class(css(web.statDef, blockChromeWeb.tabular)).children(String(value)),
        );

    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', TITLE)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          h.header
            .class(css(web.header))
            .children(
              h.div.children(
                h.h2.attr('id', TITLE).class(css(blockChrome.title)).children(p.title),
                p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
              ),
            ),
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockSemanticZoomState.BlockSemanticZoomMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', TITLE)
      .class(css(blockChrome.card, web.shell), p.className)
      .onMount(SemanticZoomCamera({ world: worldId }))
      .children(
        h.header.class(css(web.header)).children(
          h.div.children(
            h.h2.attr('id', TITLE).class(css(blockChrome.title)).children(p.title),
            p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
          ),
          h.button
            .attr('type', 'button')
            .attr('data-cmd', model.touring ? 'stop' : 'tour')
            .class(
              css(
                blockChrome.button,
                blockChrome.h8,
                blockChrome.semibold,
                blockChrome.outline,
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                blockChromeWeb.hoverFill,
              ),
            )
            .on('click', BlockSemanticZoomState.BlockSemanticZoomMessage.ToggleTour())
            .children(
              icon(h, { icon: model.touring ? Square : Play, size: 14 }),
              model.touring ? words.stopTour : words.tour,
            ),
        ),
        h.nav
          .attr('aria-label', words.mapLevel)
          .class(css(web.breadcrumbs))
          .children(...crumbEls),
        h.div.class(css(web.grid)).children(
          h.div.class(css(web.mapCol)).children(
            h.div
              .attr('data-map', '')
              .attr('role', 'application')
              .attr('aria-roledescription', 'zoomable map')
              .attr(
                'aria-label',
                'Work map. Arrows move between boxes, Enter zooms in, Escape zooms out, plus and minus zoom, Home fits the company.',
              )
              .attr('tabindex', '0')
              .class(css(web.mapApp))
              .children(
                h.svg
                  .attrs(
                    BlockSemanticZoomSvg.svgAttrs({
                      viewBox: `0 0 ${BlockSemanticZoomWorld.WORLD_W} ${BlockSemanticZoomWorld.WORLD_H}`,
                      'aria-hidden': 'true',
                    }),
                  )
                  .class(css(web.mapSvg))
                  .children(
                    h.rect.attrs(
                      BlockSemanticZoomSvg.svgAttrs({
                        x: 0,
                        y: 0,
                        width: BlockSemanticZoomWorld.WORLD_W,
                        height: BlockSemanticZoomWorld.WORLD_H,
                        rx: 14,
                        fill: 'var(--press)',
                        'fill-opacity': 0.5,
                      }),
                    ),
                    ...teamEls,
                    ...projectEls,
                    ...taskEls,
                  ),
                h.div
                  .attr('data-zoom-controls', '')
                  .class(css(web.zoomControls))
                  .children(
                    h.button
                      .attr('type', 'button')
                      .attr('data-cmd', 'zoomOut')
                      .attr('aria-label', words.zoomOut)
                      .class(
                        css(
                          blockChrome.button,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                          web.zoomBtn,
                        ),
                      )
                      .children(icon(h, { icon: Minus, size: 16 })),
                    h.span
                      .attr('data-zoom-label', '')
                      .attr('aria-hidden', 'true')
                      .class(css(web.zoomLabel, blockChromeWeb.tabular))
                      .children(model.zoom),
                    h.span
                      .attr('aria-live', 'polite')
                      .class(css(blockChromeWeb.srOnly))
                      .children(`Zoom ${model.zoom}`),
                    h.button
                      .attr('type', 'button')
                      .attr('data-cmd', 'zoomIn')
                      .attr('aria-label', words.zoomIn)
                      .class(
                        css(
                          blockChrome.button,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                          web.zoomBtn,
                        ),
                      )
                      .children(icon(h, { icon: Plus, size: 16 })),
                  ),
              ),
            h.p
              .attr('id', STATUS)
              .attr('role', 'status')
              .class(css(web.statusLine))
              .children(info.status),
          ),
          h.div.class(css(web.panel)).children(
            h.div.children(
              h.h3.class(css(web.panelTitle)).children(info.name),
              h.p.class(css(web.panelLevel)).children(info.level),
            ),
            h.dl
              .class(css(web.statsDl))
              .children(
                stat(words.openTasksLabel, info.open),
                stat(words.blocked, info.blocked),
                stat(words.nextDue, info.nextDue),
              ),
            h.div.class(css(web.progressWrap)).children(
              h.div
                .class(css(web.progressHead))
                .children(h.span.children(words.progressLabel), h.span.children(info.progress)),
              h.div
                .attr('role', 'progressbar')
                .attr('aria-label', words.progressLabel)
                .attr('aria-valuemin', '0')
                .attr('aria-valuemax', '100')
                .attr('aria-valuenow', String(info.percent))
                .class(css(web.progressTrack))
                .children(
                  h.div
                    .class(css(web.progressFill))
                    .style({ width: `${info.percent}%`, backgroundColor: 'var(--data-1-fill)' }),
                ),
            ),
            h.div.class(css(web.peopleWrap)).children(
              h.span.class(css(web.statTerm)).children(words.people),
              h.ul.class(css(web.peopleList)).children(
                info.people.map((person) =>
                  h.li
                    .key(person.initials)
                    .class(css(web.personBadge))
                    .children(
                      h.span.attr('aria-hidden', 'true').children(person.initials),
                      h.span.class(css(blockChromeWeb.srOnly)).children(person.name),
                    ),
                ),
              ),
            ),
          ),
        ),
        h.div
          .class(css(blockChromeWeb.srOnly))
          .children(
            h.p.children(words.outline),
            h.ul.children(w.mapNode('root').children.map(outline)),
          ),
      );
  },
});

/**
 * A company's work as a map that shows more as you zoom: teams, then
 * projects, then tasks. Arrow keys move between items, Enter zooms in.
 */
export function blockSemanticZoom<M>(h: Html.H<M>, options: BlockSemanticZoomOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockSemanticZoomState.blockSemanticZoomProps(options),
    onEmit: BlockSemanticZoomState.blockSemanticZoomEmit(options),
  });
}
