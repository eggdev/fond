import * as BlockSettingsPageData from '@repo/design-system/ui/block-settings-page-data';
import type { BlockSettingsPageOptions } from '@repo/design-system/ui/block-settings-page-options';
import * as BlockSettingsPageState from '@repo/design-system/ui/block-settings-page-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSettingsPageWeb as web } from '@repo/design-system/ui/web/internal/block-settings-page.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { select } from '@repo/design-system/ui/web/select';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Match, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleCheck, User } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onSaveKey =
  (queue: Queue.Queue<typeof BlockSettingsPageState.BlockSettingsPageMessage.Type, Cause.Done>) =>
  (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      Queue.offerUnsafe(queue, BlockSettingsPageState.BlockSettingsPageMessage.Saved());
    }
  };

/** Ctrl+S or Cmd+S saves while focus is anywhere inside the block. */
const SaveShortcut = Mount.makeStream('BlockSettingsPageSave', { args: {} }, (node: unknown) =>
  Stream.callback<typeof BlockSettingsPageState.BlockSettingsPageMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const onKey = onSaveKey(queue);
      node.addEventListener('keydown', onKey);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => node.removeEventListener('keydown', onKey)),
      );
    }),
  ),
);

const Control = Html.component(BlockSettingsPageState.blockSettingsPageSpec).make({
  ...BlockSettingsPageState.blockSettingsPageState,
  view: (h, model) => {
    const v = (key: string) => model.draft[key] ?? '';
    const { pending, photo, hasPhoto } = BlockSettingsPageState.blockSettingsPageView(model);
    const hue =
      BlockSettingsPageData.PHOTO_HUES[Number(photo) % BlockSettingsPageData.PHOTO_HUES.length] ??
      BlockSettingsPageData.PHOTO_HUES[0];

    const buttonClass = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChrome.h8,
        blockChrome.semibold,
        blockChromeWeb.buttonReset,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const field = (
      key: string,
      label: string,
      hint?: string,
      extra: globalThis.Record<string, string> = {},
    ) => {
      const id = `settings-page-${key}`;
      return h.div
        .key(`field-${key}`)
        .class(css(web.field))
        .children(
          h.label.attr('for', id).class(css(web.fieldLabel)).children(label),
          input(h)
            .attr('id', id)
            .attr('type', extra['type'] ?? 'text')
            .attrs(extra)
            .value(v(key))
            .on('input', ({ value }) =>
              BlockSettingsPageState.BlockSettingsPageMessage.Typed({ key, value }),
            ),
          hint === undefined ? '' : h.p.class(css(web.fieldHint)).children(hint),
        );
    };

    const heading = (title: string, blurb: string) =>
      h.div.children(
        h.h3.class(css(web.headingTitle)).children(title),
        h.p.class(css(web.headingBlurb)).children(blurb),
      );

    const switchRows = (
      rows: ReadonlyArray<{ readonly key: string; readonly title: string; readonly hint: string }>,
    ) =>
      h.ul.class(css(web.switchList)).children(
        rows.map((row) =>
          h.li
            .key(row.key)
            .class(css(web.switchRow))
            .children(
              h.span
                .class(css(web.switchCopy))
                .children(
                  h.label
                    .attr('for', `settings-page-${row.key}`)
                    .class(css(web.switchLabel))
                    .children(row.title),
                  h.span
                    .attr('id', `settings-page-${row.key}-hint`)
                    .class(css(web.fieldHint))
                    .children(row.hint),
                ),
              switchControl(h, {
                key: `settings-page-${row.key}`,
                id: `settings-page-${row.key}`,
                checked: v(row.key) === '1',
                onCheckedChange: (on) =>
                  BlockSettingsPageState.BlockSettingsPageMessage.Toggled({ key: row.key, on }),
                attrs: { 'aria-describedby': `settings-page-${row.key}-hint` },
              }),
            ),
        ),
      );

    const profile = h.div.class(css(web.stack6)).children(
      heading('Your profile', 'Patients see your name and photo on booking pages and reminders.'),
      h.div.class(css(web.stack6)).children(
        h.div.class(css(web.photoRow)).children(
          hasPhoto
            ? h.span
                .key('photo-set')
                .attr('aria-hidden', 'true')
                .class(css(web.avatarSet))
                .style({ backgroundColor: hue })
                .children(BlockSettingsPageData.initialsOf(v('name')))
            : h.span
                .key('photo-none')
                .attr('aria-hidden', 'true')
                .class(css(web.avatarNone))
                .children(icon(h, { icon: User, size: 20 })),
          h.div.class(css(web.photoActions)).children(
            h.p
              .class(css(web.headingBlurb))
              .children(
                hasPhoto ? 'Square photos work best.' : 'No photo. Patients see your initials.',
              ),
            h.div.class(css(web.photoButtons)).children(
              h.button
                .attr('type', 'button')
                .class(buttonClass(blockChrome.outline, blockChromeWeb.hoverFill))
                .on('click', BlockSettingsPageState.BlockSettingsPageMessage.ChangedPhoto())
                .children('Change photo'),
              h.button
                .attr('type', 'button')
                .disabled(!hasPhoto)
                .class(
                  buttonClass(
                    blockChrome.ghostOnFg,
                    blockChromeWeb.hoverFill,
                    !hasPhoto && blockChrome.disabled,
                    !hasPhoto && blockChromeWeb.disabled,
                  ),
                )
                .on('click', BlockSettingsPageState.BlockSettingsPageMessage.RemovedPhoto())
                .children('Remove'),
            ),
          ),
        ),
        h.div.class(css(web.grid)).children(
          field('name', 'Full name', undefined, { autocomplete: 'name' }),
          field('role', 'Role', undefined, { autocomplete: 'organization-title' }),
          field('email', 'Email', 'Reminders and receipts come from this address.', {
            autocomplete: 'email',
            type: 'email',
          }),
          h.div
            .key('field-tz')
            .class(css(web.field))
            .children(
              h.label
                .attr('for', 'settings-page-tz')
                .class(css(web.fieldLabel))
                .children('Time zone'),
              select(h, {
                key: 'settings-page-tz',
                value: v('tz'),
                onValueChange: (value) =>
                  BlockSettingsPageState.BlockSettingsPageMessage.Typed({ key: 'tz', value }),
                items: [...BlockSettingsPageData.ZONES],
                view: (s) => [
                  s.trigger(
                    {
                      className: css(web.fullWidth),
                      attrs: { id: 'settings-page-tz', 'aria-label': 'Time zone' },
                    },
                    s.value(),
                  ),
                  s.content(
                    {},
                    ...BlockSettingsPageData.ZONES.map((z) => s.item({ value: z.value })),
                  ),
                ],
              }),
              h.p.class(css(web.fieldHint)).children('Your booking hours follow this zone.'),
            ),
        ),
      ),
    );

    const body = (id: string) =>
      Match.value(id).pipe(
        Match.when('notifications', () => [
          heading(
            'Notifications',
            'Choose which events reach your inbox. Urgent changes always do.',
          ),
          switchRows(BlockSettingsPageData.NOTIFICATION_ROWS),
        ]),
        Match.when('security', () => [
          heading('Security', 'Keep your account safe on shared front-desk computers.'),
          switchRows(BlockSettingsPageData.SECURITY_ROWS),
        ]),
        Match.when('billing', () => [
          heading('Billing details', 'These details print on every invoice Fernhill sends you.'),
          h.div.class(css(web.grid)).children(
            field('billName', 'Name on invoices'),
            field('billEmail', 'Send invoices to', 'Your clinic plan renews on Dec 1.', {
              type: 'email',
            }),
          ),
        ]),
        Match.orElse(() => [profile]),
      );

    let saveBar: ReturnType<typeof h.div.key> | ReturnType<typeof h.p.key> | string = '';
    if (pending > 0) {
      saveBar = h.div
        .key('save-bar')
        .attr('role', 'group')
        .attr('aria-label', 'Unsaved changes')
        .class(css(web.saveBar))
        .children(
          h.p
            .class(css(web.saveText))
            .children(
              h.span
                .class(css(web.saveCount))
                .children(rollingNumber(h, { key: 'pending', text: String(pending) })),
              pending === 1 ? ' unsaved change' : ' unsaved changes',
            ),
          h.div
            .class(css(web.photoButtons))
            .children(
              h.button
                .attr('type', 'button')
                .class(buttonClass(blockChrome.ghostOnFg, blockChromeWeb.hoverFill))
                .on('click', BlockSettingsPageState.BlockSettingsPageMessage.Discarded())
                .children('Discard'),
              h.button
                .attr('type', 'button')
                .attr('aria-keyshortcuts', 'Control+S Meta+S')
                .class(buttonClass(blockChrome.primary))
                .on('click', BlockSettingsPageState.BlockSettingsPageMessage.Saved())
                .children('Save'),
            ),
        );
    } else if (model.notice !== null) {
      saveBar = h.p
        .key('saved')
        .class(css(web.savedNotice))
        .children(
          icon(h, { icon: CircleCheck, size: 16, className: css(web.successIcon) }),
          model.notice,
        );
    }

    return h.section
      .class(css(blockChrome.card, web.shell), h.props.className)
      .attr('aria-labelledby', 'settings-page-title')
      .onMount(SaveShortcut({}))
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div.children(
              h.h2
                .attr('id', 'settings-page-title')
                .class(css(blockChrome.title))
                .children('Account settings'),
              h.p.class(css(blockChrome.subtitle)).children('Harbour Street Physio, on Fernhill'),
            ),
          ),
        tabs(h, {
          key: 'settings-page-tabs',
          value: model.section,
          onValueChange: (id) =>
            BlockSettingsPageState.BlockSettingsPageMessage.SelectedSection({ id }),
          tabs: BlockSettingsPageData.SETTINGS_SECTIONS.map((s) => s.id),
          orientation: 'vertical',
          view: (t) =>
            t.root({ className: css(web.tabsRoot) }).children(
              h.div
                .class(css(web.navPane))
                .children(
                  t
                    .list({ className: css(web.navList, blockChromeWeb.noScrollbar) })
                    .children(
                      BlockSettingsPageData.SETTINGS_SECTIONS.map((s) =>
                        t
                          .trigger(s.id, { className: css(web.navTrigger) })
                          .children(
                            h.span
                              .class(css(web.navLabel))
                              .children(icon(h, { icon: s.icon, size: 16 }), s.label),
                          ),
                      ),
                    ),
                ),
              h.div.class(css(web.contentCol)).children(
                BlockSettingsPageData.SETTINGS_SECTIONS.map((s) =>
                  t
                    .content(s.id, { className: css(web.tabPanel) })
                    ?.key(`panel-${s.id}`)
                    .children(body(s.id)),
                ),
                h.div.class(css(web.saveWrap)).children(saveBar),
                h.p
                  .attr('role', 'status')
                  .class(css(blockChromeWeb.srOnly))
                  .children(model.notice ?? ''),
              ),
            ),
        }),
      );
  },
});

export function blockSettingsPage<M>(h: Html.H<M>, options: BlockSettingsPageOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
