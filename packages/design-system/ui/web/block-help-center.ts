import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockHelpCenterData from '@repo/design-system/ui/block-help-center-data';
import type { HelpArticle } from '@repo/design-system/ui/block-help-center-data';
import type { BlockHelpCenterOptions } from '@repo/design-system/ui/block-help-center-options';
import * as BlockHelpCenterState from '@repo/design-system/ui/block-help-center-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockHelpCenterArticleWeb as articleWeb } from '@repo/design-system/ui/web/internal/block-help-center-article.stylex';
import * as BlockHelpCenterMount from '@repo/design-system/ui/web/internal/block-help-center-mount';
import { blockHelpCenterWeb as web } from '@repo/design-system/ui/web/internal/block-help-center.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight, LifeBuoy, Search, ThumbsDown, ThumbsUp, X, Zap } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const sectionId = (id: string) => `help-center-section-${id}`;
const optionId = (i: number) => `help-center-hit-${i}`;

const Control = Html.component(BlockHelpCenterState.blockHelpCenterSpec).make({
  ...BlockHelpCenterState.blockHelpCenterState,
  view: (h, model) => {
    const { searching, hits, topic, article, countIn } =
      BlockHelpCenterState.blockHelpCenterView(model);

    const tile = (id: string, size: 'sm' | 'lg') => {
      const look = BlockHelpCenterData.TOPIC_LOOK[id] ?? { icon: Zap, hue: 'sky' as const };
      const tone = BlockColors.hueColors[look.hue];
      return h.span
        .attr('aria-hidden', 'true')
        .class(css(size === 'sm' ? web.topicTileSm : web.topicTileLg))
        .style({ backgroundColor: BlockColors.withAlpha(tone.fill, 0.2), color: tone.ink })
        .children(icon(h, { icon: look.icon, size: size === 'sm' ? 16 : 20 }));
    };

    const articleRow = (a: HelpArticle) =>
      h.li.key(a.id).children(
        h.button
          .attr('type', 'button')
          .class(css(web.articleBtn, blockChromeWeb.hoverFill))
          .on('click', BlockHelpCenterState.BlockHelpCenterMessage.OpenedArticle({ id: a.id }))
          .children(
            h.span
              .class(css(web.articleBtnLeft))
              .children(
                h.span.class(css(web.articleBtnTitle)).children(a.title),
                h.span.class(css(web.articleBtnBlurb)).children(a.blurb),
              ),
            h.span
              .class(css(web.articleBtnMeta))
              .children(`${a.minutes} min`, icon(h, { icon: ChevronRight, size: 16 })),
          ),
      );

    const backBar = (label: string) =>
      h.div.class(css(web.backBar)).children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockHelpCenterState.BlockHelpCenterMessage.Back(),
        })
          .attr('data-focus', 'back')
          .children(icon(h, { icon: ChevronLeft, size: 16 }), label),
      );

    const dropdown = searching
      ? h.div
          .key('results')
          .class(css(web.dropdown))
          .children(
            h.p
              .attr('role', 'status')
              .class(css(blockChromeWeb.srOnly))
              .children(
                hits.length === 0
                  ? 'No results'
                  : BlockHelpCenterData.plural(hits.length, 'result'),
              ),
            hits.length === 0
              ? h.p
                  .class(css(web.dropdownEmpty))
                  .children(`No articles match “${model.query.trim()}”. Try a shorter word.`)
              : h.ul
                  .attr('id', 'help-center-hits')
                  .attr('role', 'listbox')
                  .attr('aria-label', 'Articles')
                  .class(css(web.hitsList))
                  .children(
                    hits.map((a, i) =>
                      h.li
                        .key(a.id)
                        .attr('id', optionId(i))
                        .attr('role', 'option')
                        .attr('aria-selected', model.pick === i ? 'true' : 'false')
                        .class(
                          css(
                            web.hitItem,
                            model.pick === i ? web.hitItemActive : blockChromeWeb.hoverFill,
                          ),
                        )
                        .on(
                          'mousedown',
                          BlockHelpCenterState.BlockHelpCenterMessage.OpenedArticle({ id: a.id }),
                          {
                            preventDefault: true,
                          },
                        )
                        .children(
                          h.span.class(css(web.hitTitle)).children(a.title),
                          h.span.class(css(web.hitBlurb)).children(a.blurb),
                        ),
                    ),
                  ),
          )
      : '';

    const home = h.div
      .key('home')
      .class(css(web.homeWrap))
      .children(
        h.div.class(css(web.hero)).children(
          h.h1.class(css(web.heroTitle)).children('What can we help you with?'),
          h.div.class(css(web.searchBarRow)).children(
            icon(h, { icon: Search, size: 16 }),
            h.div.class(css(web.searchWrap)).children(
              input(h, { className: css(web.searchInput) })
                .attr('type', 'search')
                .attr('role', 'combobox')
                .attr('aria-label', 'Search the help centre')
                .attr('aria-expanded', searching ? 'true' : 'false')
                .attr(
                  'aria-controls',
                  searching && hits.length > 0 ? 'help-center-hits' : undefined,
                )
                .attr('aria-activedescendant', model.pick >= 0 ? optionId(model.pick) : undefined)
                .attr('data-focus', 'search')
                .attr('autocomplete', 'off')
                .attr('spellcheck', 'false')
                .attr('placeholder', 'Search, like reminders or waitlist')
                .value(model.query)
                .on('input', ({ value }) =>
                  BlockHelpCenterState.BlockHelpCenterMessage.Typed({ value }),
                )
                .on('keydown', ({ key }) => {
                  let msg: typeof BlockHelpCenterState.BlockHelpCenterMessage.Type | undefined;
                  if (key === 'Escape' && searching) {
                    msg = BlockHelpCenterState.BlockHelpCenterMessage.Cleared();
                  } else if (searching) {
                    if (key === 'ArrowDown') {
                      msg = BlockHelpCenterState.BlockHelpCenterMessage.Picked({ delta: 1 });
                    } else if (key === 'ArrowUp') {
                      msg = BlockHelpCenterState.BlockHelpCenterMessage.Picked({ delta: -1 });
                    } else if (key === 'Enter' && model.pick >= 0) {
                      const picked = hits[model.pick];
                      if (picked !== undefined) {
                        msg = BlockHelpCenterState.BlockHelpCenterMessage.OpenedArticle({
                          id: picked.id,
                        });
                      }
                    }
                  }
                  return msg;
                }),
              searching
                ? button(h, {
                    variant: 'ghost',
                    size: 'icon-sm',
                    className: css(web.clearBtn),
                    onPress: BlockHelpCenterState.BlockHelpCenterMessage.Cleared(),
                  })
                    .key('clear')
                    .attr('aria-label', 'Clear search')
                    .children(icon(h, { icon: X, size: 16 }))
                : '',
              dropdown,
            ),
          ),
          h.div.class(css(web.tryRow)).children(
            'Try',
            ...BlockHelpCenterData.TRY_QUERIES.map((word) =>
              button(h, {
                variant: 'outline',
                size: 'sm',
                onPress: BlockHelpCenterState.BlockHelpCenterMessage.Tried({ text: word }),
                label: word,
              }).key(`try-${word}`),
            ),
          ),
        ),
        h.h2.class(css(web.sectionLabel)).children('Browse by topic'),
        h.ul.class(css(web.topicsGrid)).children(
          BlockHelpCenterData.HELP_TOPICS.map((t) =>
            h.li.key(t.id).children(
              h.button
                .attr('type', 'button')
                .class(css(web.topicCard, blockChromeWeb.hoverFill))
                .on('click', BlockHelpCenterState.BlockHelpCenterMessage.OpenedTopic({ id: t.id }))
                .children(
                  tile(t.id, 'sm'),
                  h.span.class(css(web.topicTitle)).children(t.title),
                  h.span.class(css(web.topicBlurb)).children(t.blurb),
                  h.span
                    .class(css(web.topicCount))
                    .children(BlockHelpCenterData.plural(countIn(t.id), 'article')),
                ),
            ),
          ),
        ),
        h.h2.class(css(web.popularLabel)).children('Popular articles'),
        h.ul.class(css(web.articleList)).children(
          BlockHelpCenterData.POPULAR_ARTICLE_IDS.flatMap((id) => {
            const found = BlockHelpCenterData.HELP_ARTICLES.find((a) => a.id === id);
            return found === undefined ? [] : [articleRow(found)];
          }),
        ),
      );

    const topicView = topic
      ? h.div
          .key(`topic-${topic.id}`)
          .children(
            backBar('Help home'),
            h.div
              .class(css(web.topicHeader))
              .children(
                tile(topic.id, 'lg'),
                h.div.children(
                  h.h1.class(css(web.pageTitle)).children(topic.title),
                  h.p.class(css(web.pageSubtitle)).children(topic.blurb),
                ),
              ),
            h.div
              .class(css(web.topicListWrap))
              .children(
                h.ul
                  .class(css(web.articleList))
                  .children(
                    BlockHelpCenterData.HELP_ARTICLES.filter((a) => a.topic === topic.id).map(
                      articleRow,
                    ),
                  ),
              ),
          )
      : '';

    const articleView =
      article && topic
        ? h.div.key(`article-${article.id}`).children(
            backBar(topic.title),
            h.div
              .class(css(articleWeb.articleGrid))
              .onMount(
                BlockHelpCenterMount.helpCenterSpy({
                  ids: article.sections.map((s) => s.id).join('\n'),
                  jumpSeq: model.jumpSeq,
                  jumpId: model.jumpId,
                }),
              )
              .children(
                h.nav
                  .attr('aria-label', 'On this page')
                  .class(css(articleWeb.tocCol))
                  .children(
                    h.div.class(css(articleWeb.tocSticky)).children(
                      h.p.class(css(articleWeb.tocHeading)).children('On this page'),
                      h.ul.class(css(articleWeb.tocList)).children(
                        article.sections.map((s) => {
                          const on = model.active === s.id;
                          return h.li.key(s.id).children(
                            h.button
                              .attr('type', 'button')
                              .attr('aria-current', on ? 'location' : undefined)
                              .class(
                                css(
                                  articleWeb.tocBtn,
                                  on && articleWeb.tocBtnActive,
                                  blockChromeWeb.hoverInk,
                                ),
                              )
                              .on(
                                'click',
                                BlockHelpCenterState.BlockHelpCenterMessage.Jumped({ id: s.id }),
                              )
                              .children(s.title),
                          );
                        }),
                      ),
                    ),
                  ),
                h.article.children(
                  h.h1.class(css(web.pageTitle)).children(article.title),
                  h.p
                    .class(css(web.pageSubtitle))
                    .children(`${topic.title}, ${article.minutes} minute read`),
                  article.sections.map((s) =>
                    h.section
                      .key(s.id)
                      .attr('id', sectionId(s.id))
                      .attr('data-section-id', s.id)
                      .class(css(articleWeb.articleSection))
                      .children(
                        h.h2.class(css(articleWeb.sectionTitle)).children(s.title),
                        s.body.map((p, i) =>
                          h.p.key(`${s.id}-${i}`).class(css(articleWeb.sectionBody)).children(p),
                        ),
                      ),
                  ),
                  h.div.class(css(articleWeb.helpfulBar)).children(
                    model.helpful === ''
                      ? h.span
                          .key('ask')
                          .class(css(articleWeb.helpfulBar))
                          .children(
                            'Was this article helpful?',
                            button(h, {
                              variant: 'outline',
                              size: 'sm',
                              onPress: BlockHelpCenterState.BlockHelpCenterMessage.Helpful({
                                value: 'yes',
                              }),
                            }).children(icon(h, { icon: ThumbsUp, size: 16 }), 'Yes'),
                            button(h, {
                              variant: 'outline',
                              size: 'sm',
                              onPress: BlockHelpCenterState.BlockHelpCenterMessage.Helpful({
                                value: 'no',
                              }),
                            }).children(icon(h, { icon: ThumbsDown, size: 16 }), 'No'),
                          )
                      : h.p
                          .key('thanks')
                          .attr('role', 'status')
                          .class(css(articleWeb.helpfulThanks))
                          .children(
                            'Thank you. Your answer goes straight to the team that writes these.',
                          ),
                  ),
                ),
              ),
          )
        : '';

    let activeView = articleView;
    if (model.view === 'home') {
      activeView = home;
    } else if (model.view === 'topic') {
      activeView = topicView;
    }

    return h.section
      .attr('aria-label', 'Fernhill help centre')
      .class(css(blockChrome.card, web.shell))
      .onMount(BlockHelpCenterMount.helpCenterFocus({ seq: model.focusSeq, target: 'search' }))
      .children(
        h.header.class(css(web.topBar)).children(
          h.div
            .class(css(web.brand))
            .children(
              icon(h, { icon: LifeBuoy, size: 16 }),
              h.span.class(css(web.brandName)).children('Fernhill'),
              h.span.class(css(web.brandSub)).children('Help'),
            ),
          button(h, {
            variant: 'outline',
            size: 'sm',
            element: h.a.attr('href', 'mailto:support@fernhill.example'),
            label: 'Contact support',
          }),
        ),
        h.div
          .attr('id', BlockHelpCenterMount.SCROLLER_ID)
          .attr('tabindex', '-1')
          .class(css(web.scroller))
          .onMount(
            BlockHelpCenterMount.helpCenterScrollTop({
              view: `${model.view}-${model.topic}-${model.article}`,
            }),
          )
          .children(activeView),
      );
  },
});

/**
 * Help centre: search articles with instant results, browse by topic, read
 * multi-section articles with a scroll-spied outline and helpfulness feedback.
 */
export function blockHelpCenter<M>(h: Html.H<M>, options: BlockHelpCenterOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
