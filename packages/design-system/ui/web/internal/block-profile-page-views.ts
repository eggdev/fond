import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProfilePageData from '@repo/design-system/ui/block-profile-page-data';
import * as BlockProfilePageState from '@repo/design-system/ui/block-profile-page-state';
import type { BlockProfilePageModel } from '@repo/design-system/ui/block-profile-page-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockProfilePageWeb as web } from '@repo/design-system/ui/web/internal/block-profile-page.stylex';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as WebSheet from '@repo/design-system/ui/web/sheet';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as stylex from '@stylexjs/stylex';
import { Effect, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Pencil, Star } from 'lucide';

export type ProfileMessage = typeof BlockProfilePageState.BlockProfilePageMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const FocusSelect = Mount.make('ProfileFocusName', { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function* () {
    if (node instanceof HTMLInputElement) {
      requestAnimationFrame(() => {
        node.focus();
        node.select();
      });
    }
    yield* Stream.runDrain(changes);
  }).pipe(Effect.as(Component.noop)),
);

export function profileBanner<M>(h: Html.H<M>) {
  return h.svg
    .attr('viewBox', '0 0 640 160')
    .attr('preserveAspectRatio', 'xMidYMid slice')
    .attr('aria-hidden', 'true')
    .class(css(web.banner))
    .children(
      h.rect
        .attr('width', '640')
        .attr('height', '160')
        .attr('fill', BlockColors.withAlpha(BlockColors.hueColors.sky.fill, 0.2)),
      h.circle
        .attr('cx', '470')
        .attr('cy', '70')
        .attr('r', '34')
        .attr('fill', BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.72)),
      h.path
        .attr('d', 'M0 110C90 70 180 80 270 105S450 140 640 95V160H0Z')
        .attr('fill', BlockColors.withAlpha(BlockColors.hueColors.violet.fill, 0.45)),
      h.path
        .attr('d', 'M0 130C120 100 230 115 330 132S520 150 640 120V160H0Z')
        .attr('fill', BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.6)),
      h.path
        .attr('d', 'M0 150C140 132 260 140 380 152S560 160 640 146V160H0Z')
        .attr('fill', BlockColors.withAlpha(BlockColors.hueColors.violet.fill, 0.5)),
      h.path
        .attr('d', 'M96 130c10-22 22-38 40-50M118 132c4-16 12-30 26-40')
        .attr('stroke', BlockColors.hueColors.green.fill)
        .attr('stroke-width', '3')
        .attr('fill', 'none')
        .attr('stroke-linecap', 'round'),
    );
}

export function activityList<M>(h: Html.H<M>) {
  return h.ol.class(css(web.activityList)).children(
    BlockProfilePageData.PROFILE_ACTIVITY.map((a) =>
      h.li
        .key(a.text)
        .class(css(web.activityItem))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.dot, web.activityDot))
            .style({ backgroundColor: a.color }),
          h.div.children(
            h.p.class(css(web.activityText)).children(a.text),
            h.p.class(css(web.activityWhen)).children(a.when),
          ),
        ),
    ),
  );
}

export function projectsGrid(h: Html.H<ProfileMessage>, starred: ReadonlyArray<string>) {
  return h.ul.class(css(web.projectsGrid)).children(
    BlockProfilePageData.PROFILE_PROJECTS.map((p) => {
      const on = starred.includes(p.id);
      const count = p.stars + (on ? 1 : 0);
      return h.li
        .key(p.id)
        .class(css(web.projectCard))
        .children(
          h.div.class(css(web.projectHead)).children(
            h.div
              .class(css(web.projectTitleWrap))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.dot))
                  .style({ backgroundColor: p.color }),
                h.h3.class(css(web.projectTitle)).children(p.title),
              ),
            h.button
              .attr('type', 'button')
              .attr('aria-pressed', on ? 'true' : 'false')
              .attr('aria-label', `${on ? 'Unstar' : 'Star'} ${p.title}, ${count} stars`)
              .class(css(web.starButton, blockChromeWeb.interactive, blockChromeWeb.hoverFill))
              .on('click', BlockProfilePageState.BlockProfilePageMessage.Starred({ id: p.id }))
              .children(
                icon(h, { icon: Star, size: 16 }),
                rollingNumber(h, { key: `star-${p.id}`, text: String(count) }),
              ),
          ),
          h.p.class(css(web.projectDesc)).children(p.text),
        );
    }),
  );
}

export function editProfileSheet(h: Html.H<ProfileMessage>, model: BlockProfilePageModel) {
  const field = (id: (typeof BlockProfilePageData.PROFILE_FIELDS)[number]['id'], label: string) => {
    const value = model.draft[id] ?? '';
    const fieldId = `profile-${id}`;
    const bad = id === 'name' && model.invalid;
    return h.div
      .key(id)
      .class(css(web.fieldWrap))
      .children(
        uiLabel(h, { htmlFor: fieldId }).children(label),
        id === 'bio'
          ? textarea(h, {})
              .attr('id', fieldId)
              .value(value)
              .on('input', ({ value: next }: { readonly value: string }) =>
                BlockProfilePageState.BlockProfilePageMessage.Edited({ field: id, value: next }),
              )
          : (id === 'name' ? input(h, {}).onMount(FocusSelect({})) : input(h, {}))
              .attr('id', fieldId)
              .attr('aria-invalid', bad ? 'true' : undefined)
              .attr('aria-describedby', bad ? 'profile-name-error' : undefined)
              .value(value)
              .on('input', ({ value: next }: { readonly value: string }) =>
                BlockProfilePageState.BlockProfilePageMessage.Edited({ field: id, value: next }),
              ),
        bad
          ? h.p
              .attr('id', 'profile-name-error')
              .attr('role', 'alert')
              .class(css(web.errorText))
              .children('Your name cannot be empty.')
          : '',
      );
  };

  return WebSheet.sheet(h, {
    key: 'profile-sheet',
    open: model.open,
    onOpenChange: (open) => BlockProfilePageState.BlockProfilePageMessage.SetOpen({ open }),
    view: (s) =>
      h.div.style({ display: 'contents' }).children(
        s.trigger(button(h, {})).children(icon(h, { icon: Pencil, size: 14 }), 'Edit profile'),
        s.content()?.children(
          WebSheet.sheetHeader(h, {}).children(
            s.title().children('Edit profile'),
            s.description().children('Colleagues at every Fernhill clinic see this profile.'),
          ),
          h.form
            .class(css(web.sheetBody))
            .on('submit', BlockProfilePageState.BlockProfilePageMessage.SavedProfile(), {
              preventDefault: true,
            })
            .children(BlockProfilePageData.PROFILE_FIELDS.map((f) => field(f.id, f.label))),
          WebSheet.sheetFooter(h, {}).children(
            s
              .close(
                button(h, {
                  variant: 'outline',
                  onPress: BlockProfilePageState.BlockProfilePageMessage.Cancelled(),
                }),
              )
              .children('Cancel'),
            button(h, {
              onPress: BlockProfilePageState.BlockProfilePageMessage.SavedProfile(),
            }).children('Save profile'),
          ),
        ),
      ),
  });
}
