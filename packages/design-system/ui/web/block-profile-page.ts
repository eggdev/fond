import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProfilePageData from '@repo/design-system/ui/block-profile-page-data';
import type { BlockProfilePageOptions } from '@repo/design-system/ui/block-profile-page-options';
import * as BlockProfilePageState from '@repo/design-system/ui/block-profile-page-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockProfilePageViews from '@repo/design-system/ui/web/internal/block-profile-page-views';
import { blockProfilePageWeb as web } from '@repo/design-system/ui/web/internal/block-profile-page.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { tabs as uiTabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CalendarDays, Globe, MapPin, Share2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const LinkCopier = Mount.make(
  'ProfileLinkCopy',
  { args: { nonce: Schema.Number } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce }) =>
      Effect.promise(async () => {
        if (nonce === 0) {
          return;
        }
        try {
          await navigator.clipboard.writeText(`https://${BlockProfilePageData.PROFILE_SITE}`);
        } catch {
          // Clipboard access can be denied in tests or restricted contexts.
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(BlockProfilePageState.blockProfilePageSpec).make({
  ...BlockProfilePageState.blockProfilePageState,
  view: (h, model) => {
    const { profile } = model;
    const name = profile['name'] ?? '';
    const initials = BlockProfilePageState.profileInitials(name);
    const site = profile['site'] ?? '';
    const href = BlockProfilePageState.profileHref(site);

    const stat = (s: (typeof BlockProfilePageData.PROFILE_STATS)[number], index: number) =>
      h.div
        .key(s.id)
        .class(css(web.statCell, index > 0 && web.statCellBorder))
        .children(
          h.dt.class(css(web.statLabel)).children(s.label),
          h.dd.class(css(web.statValue, blockChromeWeb.tabular)).children(
            rollingNumber(h, {
              key: `stat-${s.id}`,
              text: model.statsReady ? s.text : s.text.replaceAll(/\d/gu, '0'),
            }),
          ),
        );

    const tabs = uiTabs(h, {
      key: 'profile-tabs',
      value: model.tab,
      variant: 'underline',
      onValueChange: (value) =>
        BlockProfilePageState.BlockProfilePageMessage.SelectedTab({ value }),
      tabs: [{ value: 'activity' }, { value: 'projects' }],
      view: (t) =>
        t
          .root()
          .children(
            t
              .list()
              .children(
                t.trigger('activity').children('Activity'),
                t
                  .trigger('projects')
                  .children(`Projects ${BlockProfilePageData.PROFILE_PROJECTS.length}`),
              ),
            t.content('activity')?.children(BlockProfilePageViews.activityList(h)),
            t.content('projects')?.children(BlockProfilePageViews.projectsGrid(h, model.starred)),
          ),
    });

    return h.section
      .attr('aria-labelledby', 'profile-page-title')
      .class(css(blockChrome.card, web.card))
      .children(
        BlockProfilePageViews.profileBanner(h),
        h.div.class(css(web.body)).children(
          h.div.class(css(web.topRow)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.avatarWrap))
              .style({
                backgroundColor: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.22),
              })
              .children(initials),
            h.div
              .class(css(web.actions))
              .onMount(LinkCopier({ nonce: model.shareNonce }))
              .children(
                button(h, {
                  variant: 'outline',
                  onPress: BlockProfilePageState.BlockProfilePageMessage.Shared(),
                }).children(icon(h, { icon: Share2, size: 14 }), 'Share'),
                BlockProfilePageViews.editProfileSheet(h, model),
              ),
          ),
          h.div.children(
            h.h2.attr('id', 'profile-page-title').class(css(web.name)).children(name),
            h.p
              .class(css(web.handle))
              .children(
                `@${name.toLowerCase().replaceAll(/\s+/gu, '.')}, ${profile['role'] ?? ''}`,
              ),
          ),
          h.p.class(css(web.bio)).children(profile['bio'] ?? ''),
          h.ul
            .class(css(web.metaList))
            .children(
              h.li
                .class(css(web.metaItem))
                .children(
                  icon(h, { icon: MapPin, size: 14 }),
                  h.span.children(profile['place'] ?? ''),
                ),
              h.li
                .class(css(web.metaItem))
                .children(
                  icon(h, { icon: Globe, size: 14 }),
                  h.a
                    .attr('href', href)
                    .attr('target', '_blank')
                    .attr('rel', 'noreferrer')
                    .class(css(web.siteLink))
                    .children(site),
                ),
              h.li
                .class(css(web.metaItem))
                .children(icon(h, { icon: CalendarDays, size: 14 }), 'Joined March 2021'),
            ),
          h.dl
            .class(css(web.statsGrid))
            .children(BlockProfilePageData.PROFILE_STATS.map((s, i) => stat(s, i))),
        ),
        h.div.class(css(web.tabsWrap)).children(tabs),
        h.p.attr('aria-live', 'polite').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

export function blockProfilePage<M>(h: Html.H<M>, options: BlockProfilePageOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
