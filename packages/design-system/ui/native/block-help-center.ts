import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockHelpCenterData from '@repo/design-system/ui/block-help-center-data';
import type { HelpArticle } from '@repo/design-system/ui/block-help-center-data';
import type { BlockHelpCenterOptions } from '@repo/design-system/ui/block-help-center-options';
import * as BlockHelpCenterState from '@repo/design-system/ui/block-help-center-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight, LifeBuoy, Search, ThumbsDown, ThumbsUp, X, Zap } from 'lucide';

const Control = Native.component({
  ...BlockHelpCenterState.blockHelpCenterSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockHelpCenterState.blockHelpCenterState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { searching, hits, topic, article, countIn } =
      BlockHelpCenterState.blockHelpCenterView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const tile = (id: string, large = false) => {
      const look = BlockHelpCenterData.TOPIC_LOOK[id] ?? { icon: Zap, hue: 'sky' as const };
      const tone = BlockColors.hueColors[look.hue];
      const size = large ? 40 : 32;
      return h.view
        .style({
          width: size,
          height: size,
          borderRadius: 8,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.2)),
        })
        .children(
          icon(h, { icon: look.icon, size: large ? 20 : 16, color: nativeColor(tone.ink) }),
        );
    };

    const articleRow = (a: HelpArticle) =>
      Pressable(h, {
        onPress: BlockHelpCenterState.BlockHelpCenterMessage.OpenedArticle({ id: a.id }),
      })
        .key(a.id)
        .prop('accessible', true)
        .prop('accessibilityLabel', a.title)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: 8,
        })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(a.title),
              h.text.style(mutedText).children(a.blurb),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              h.text.style(smallMuted).children(`${a.minutes} min`),
              icon(h, { icon: ChevronRight, size: 16, color: theme.fgMuted }),
            ),
        );

    const backBar = (label: string) =>
      h.view.style({ paddingHorizontal: 20, paddingTop: 16, alignItems: 'flex-start' }).children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockHelpCenterState.BlockHelpCenterMessage.Back(),
          label,
        }).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              icon(h, { icon: ChevronLeft, size: 16, color: theme.fg }),
              h.text.style({ ...bodyText, fontWeight: '600' }).children(label),
            ),
        ),
      );

    const home = h.view
      .key('home')
      .style({ paddingHorizontal: 20, paddingBottom: 24, gap: 16 })
      .children(
        h.view.style({ alignItems: 'center', paddingTop: 24, gap: 14 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 24,
              lineHeight: 30,
              fontWeight: '600',
              color: theme.fg,
              textAlign: 'center',
            })
            .children('What can we help you with?'),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' })
            .children(
              icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
              h.view.style({ flex: 1 }).children(
                input(h, {})
                  .prop('accessibilityLabel', 'Search the help centre')
                  .prop('placeholder', 'Search, like reminders or waitlist')
                  .prop('value', model.query)
                  .on('input', ({ value }) =>
                    BlockHelpCenterState.BlockHelpCenterMessage.Typed({ value }),
                  ),
              ),
              searching &&
                Pressable(h, {
                  onPress: BlockHelpCenterState.BlockHelpCenterMessage.Cleared(),
                  props: { hitSlop: 6 },
                })
                  .prop('accessible', true)
                  .prop('accessibilityLabel', 'Clear search')
                  .children(icon(h, { icon: X, size: 16, color: theme.fg })),
            ),
          searching &&
            h.view
              .key('results')
              .style({
                width: '100%',
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                backgroundColor: theme.surfaceRaised,
                padding: 6,
              })
              .children(
                hits.length === 0
                  ? h.text
                      .style({ ...mutedText, padding: 10 })
                      .children(`No articles match “${model.query.trim()}”. Try a shorter word.`)
                  : h.view.children(
                      hits.map((a) =>
                        Pressable(h, {
                          onPress: BlockHelpCenterState.BlockHelpCenterMessage.OpenedArticle({
                            id: a.id,
                          }),
                        })
                          .key(a.id)
                          .prop('accessible', true)
                          .prop('accessibilityLabel', a.title)
                          .style({ borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 })
                          .children(
                            h.text.style({ ...bodyText, fontWeight: '500' }).children(a.title),
                            h.text.style(smallMuted).children(a.blurb),
                          ),
                      ),
                    ),
              ),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
            .children(
              h.text.style(mutedText).children('Try'),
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
        h.text.style(mutedText).children('Browse by topic'),
        h.view.style({ gap: 10 }).children(
          BlockHelpCenterData.HELP_TOPICS.map((t) =>
            Pressable(h, {
              onPress: BlockHelpCenterState.BlockHelpCenterMessage.OpenedTopic({ id: t.id }),
            })
              .key(t.id)
              .prop('accessible', true)
              .prop('accessibilityLabel', t.title)
              .style({
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                padding: 14,
                gap: 6,
              })
              .children(
                tile(t.id),
                h.text.style({ ...bodyText, fontWeight: '600' }).children(t.title),
                h.text.style(mutedText).children(t.blurb),
                h.text
                  .style(smallMuted)
                  .children(BlockHelpCenterData.plural(countIn(t.id), 'article')),
              ),
          ),
        ),
        h.text.style({ ...mutedText, marginTop: 8 }).children('Popular articles'),
        h.view.children(
          BlockHelpCenterData.POPULAR_ARTICLE_IDS.flatMap((id) => {
            const found = BlockHelpCenterData.HELP_ARTICLES.find((a) => a.id === id);
            return found === undefined ? [] : [articleRow(found)];
          }),
        ),
      );

    const topicView = topic
      ? h.view
          .key(`topic-${topic.id}`)
          .style({ paddingBottom: 24, gap: 12 })
          .children(
            backBar('Help home'),
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 })
              .children(
                tile(topic.id, true),
                h.view.style({ flex: 1 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 20,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(topic.title),
                  h.text.style(mutedText).children(topic.blurb),
                ),
              ),
            h.view
              .style({ paddingHorizontal: 8 })
              .children(
                BlockHelpCenterData.HELP_ARTICLES.filter((a) => a.topic === topic.id).map(
                  articleRow,
                ),
              ),
          )
      : undefined;

    const articleView =
      article && topic
        ? h.view
            .key(`article-${article.id}`)
            .style({ paddingBottom: 28, gap: 16 })
            .children(
              backBar(topic.title),
              h.view.style({ paddingHorizontal: 20, gap: 14 }).children(
                h.view.style({ gap: 4 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 20,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(article.title),
                  h.text
                    .style(mutedText)
                    .children(`${topic.title}, ${article.minutes} minute read`),
                ),
                ...article.sections.map((s) =>
                  h.view
                    .key(s.id)
                    .style({ gap: 6 })
                    .children(
                      h.text
                        .style({ ...bodyText, fontWeight: '600', fontSize: 16 })
                        .children(s.title),
                      ...s.body.map((p, i) =>
                        h.text.key(`${s.id}-${i}`).style(bodyText).children(p),
                      ),
                    ),
                ),
                h.view
                  .style({
                    borderWidth: 0,
                    borderTopWidth: 1,
                    borderStyle: 'solid',
                    borderColor: theme.line,
                    paddingTop: 14,
                    gap: 10,
                  })
                  .children(
                    model.helpful === ''
                      ? h.view
                          .style({
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 10,
                          })
                          .children(
                            h.text.style(mutedText).children('Was this article helpful?'),
                            button(h, {
                              variant: 'outline',
                              size: 'sm',
                              onPress: BlockHelpCenterState.BlockHelpCenterMessage.Helpful({
                                value: 'yes',
                              }),
                              label: 'Yes',
                            }).children(
                              h.view
                                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                                .children(
                                  icon(h, { icon: ThumbsUp, size: 16, color: theme.fg }),
                                  h.text.style({ ...bodyText, fontWeight: '600' }).children('Yes'),
                                ),
                            ),
                            button(h, {
                              variant: 'outline',
                              size: 'sm',
                              onPress: BlockHelpCenterState.BlockHelpCenterMessage.Helpful({
                                value: 'no',
                              }),
                              label: 'No',
                            }).children(
                              h.view
                                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                                .children(
                                  icon(h, { icon: ThumbsDown, size: 16, color: theme.fg }),
                                  h.text.style({ ...bodyText, fontWeight: '600' }).children('No'),
                                ),
                            ),
                          )
                      : h.text
                          .style(mutedText)
                          .children(
                            'Thank you. Your answer goes straight to the team that writes these.',
                          ),
                  ),
              ),
            )
        : undefined;

    let activeView = articleView;
    if (model.view === 'home') {
      activeView = home;
    } else if (model.view === 'topic') {
      activeView = topicView;
    }

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          height: 57,
          borderWidth: 0,
          borderBottomWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              icon(h, { icon: LifeBuoy, size: 16, color: '#38bdf8' }),
              h.text.style({ ...bodyText, fontWeight: '600' }).children('Fernhill'),
              h.text.style(mutedText).children('Help'),
            ),
          button(h, { variant: 'outline', size: 'sm', label: 'Contact support' }),
        ),
      activeView,
    );
  },
});

/**
 * Help centre: search articles with instant results, browse by topic, read
 * multi-section articles and submit helpfulness feedback.
 */
export function blockHelpCenter<M>(h: ThemedH<M>, options: BlockHelpCenterOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
