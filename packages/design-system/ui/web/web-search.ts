import { webSearch as webSearchStyles } from '@repo/design-system/ui/styles/web-search';
import type { WebSearchOptions, WebSearchStatus } from '@repo/design-system/ui/web-search-options';
import * as WebSearchState from '@repo/design-system/ui/web-search-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { webSearchWeb } from '@repo/design-system/ui/web/internal/web-search.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUpRight, ChevronUp, CircleCheck, CircleDashed, Globe, Search } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const BULLETS = {
  pending: { icon: CircleDashed, style: webSearchStyles.statusPending },
  loading: { icon: Globe, style: webSearchStyles.statusLoading },
  done: { icon: CircleCheck, style: webSearchStyles.statusDone },
} as const;

const Control = Html.component(WebSearchState.webSearchSpec).make({
  ...WebSearchState.webSearchState,
  view: (h, model) => {
    const view = WebSearchState.webSearchView(model, h.props);
    const bullet = (status: WebSearchStatus) =>
      icon(h, {
        icon: BULLETS[status].icon,
        size: 14,
        className: classes(BULLETS[status].style, status === 'loading' && webSearchWeb.spinning),
      });
    return h.div
      .class(classes(webSearchStyles.root, webSearchWeb.root), h.props.className)
      .attr('data-state', view.done ? 'done' : 'loading')
      .children(
        h.div.class(classes(webSearchStyles.header)).children(
          icon(h, { icon: Search, size: 14, className: classes(webSearchStyles.headerIcon) }),
          h.span
            .attrs({ role: 'status' })
            .class(classes(webSearchStyles.label, webSearchWeb.ellipsis))
            .children(
              h.span
                .key(view.done ? 'done' : 'working')
                .class(classes(!view.done && webSearchWeb.shimmer))
                .children(`${view.label} `),
              h.span.class(classes(webSearchStyles.quote)).children(`“${h.props.query}”`),
            ),
          h.button
            .attrs({
              type: 'button',
              'aria-label': 'Toggle results',
              'aria-expanded': view.open ? 'true' : 'false',
            })
            .on('click', WebSearchState.WebSearchMessage.Toggled())
            .class(classes(webSearchStyles.toggle, webSearchWeb.toggle))
            .children(
              icon(h, {
                icon: ChevronUp,
                size: 12,
                className: classes(webSearchWeb.chevron, !view.open && webSearchWeb.chevronClosed),
              }),
            ),
        ),
        view.open &&
          h.div
            .key('results')
            .class(classes(webSearchStyles.results))
            .children(
              h.span.class(classes(webSearchStyles.rail, webSearchWeb.rail)),
              h.ul.class(classes(webSearchStyles.list)).children(
                view.sites.map(({ site, status }) =>
                  h.li.key(site.url).children(
                    h.a
                      .attrs({
                        href: `https://${site.url}`,
                        target: '_blank',
                        rel: 'noreferrer',
                        'aria-label': `${site.title}, ${site.url}, ${WebSearchState.statusLabel(status)}`,
                      })
                      .attr('data-state', status)
                      .class(classes(webSearchStyles.site, webSearchWeb.site))
                      .children(
                        h.span.class(classes(webSearchStyles.bullet)).children(bullet(status)),
                        h.span
                          .class(
                            classes(
                              webSearchStyles.title,
                              status === 'pending' && webSearchStyles.titlePending,
                              status === 'loading' && webSearchWeb.shimmer,
                            ),
                          )
                          .children(site.title),
                        h.span.class(classes(webSearchStyles.sep)).children('·'),
                        h.span
                          .class(classes(webSearchStyles.url, webSearchWeb.ellipsis))
                          .children(site.url),
                        status === 'done' &&
                          icon(h, {
                            icon: ArrowUpRight,
                            size: 12,
                            className: classes(webSearchStyles.headerIcon),
                          }),
                      ),
                  ),
                ),
              ),
            ),
      );
  },
});

/**
 * A search that reports the pages it reads: each result goes from a dotted ring to a
 * spinning globe to a check. Toggle the chevron to fold the list of sources.
 */
export function webSearch<M>(h: Html.H<M>, options: WebSearchOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: WebSearchState.webSearchProps(options),
  });
}
