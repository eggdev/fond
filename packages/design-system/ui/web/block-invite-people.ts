import * as BlockInvitePeopleData from '@repo/design-system/ui/block-invite-people-data';
import type { SuggestionRow } from '@repo/design-system/ui/block-invite-people-data';
import type { BlockInvitePeopleOptions } from '@repo/design-system/ui/block-invite-people-options';
import * as BlockInvitePeopleState from '@repo/design-system/ui/block-invite-people-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockInvitePeoplePendingWeb as pendingWeb } from '@repo/design-system/ui/web/internal/block-invite-people-pending.stylex';
import { blockInvitePeopleWeb as web } from '@repo/design-system/ui/web/internal/block-invite-people.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, TriangleAlert, UserPlus, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const BAR_COLORS = {
  members: '#60a5fa',
  pending: '#c4b5fd',
  added: '#4ade80',
} as const;

const Control = Html.component(BlockInvitePeopleState.blockInvitePeopleSpec).make({
  ...BlockInvitePeopleState.blockInvitePeopleState,
  view: (h, model) => {
    const { pendingCount, chipInfo, newCount, total, over, bad, denominator, rows, listOpen } =
      BlockInvitePeopleState.blockInvitePeopleView(model);

    const segment = (key: string, n: number, backgroundColor: string) =>
      h.span
        .key(key)
        .class(css(web.barSegment))
        .style({ width: `${(n / denominator) * 100}%`, backgroundColor });

    const legend = (backgroundColor: string, label: string, n: number) =>
      h.div
        .class(css(web.legendItem))
        .children(
          h.span.attr('aria-hidden', 'true').class(css(web.legendDot)).style({ backgroundColor }),
          h.dt.class(css(web.legendTerm)).children(label),
          h.dd.class(css(web.legendDef)).children(String(n)),
        );

    const avatarStack = h.div
      .class(css(web.avatarStack))
      .attr('role', 'img')
      .attr('aria-label', `${model.members} people on the team`)
      .children(
        ...BlockInvitePeopleData.TEAM_AVATARS.map((t, i) =>
          h.span
            .key(t.id)
            .class(css(web.avatarRing, i > 0 && web.avatarOverlap))
            .style({ backgroundColor: BlockInvitePeopleData.avatarFillAt(i) })
            .children(BlockInvitePeopleData.initialsOf(t.name)),
        ),
        h.span
          .attr('aria-hidden', 'true')
          .class(css(web.avatarOverflow))
          .children(`+${Math.max(0, model.members - 5)}`),
      );

    const header = h.header
      .class(css(web.header))
      .children(
        h.div.children(
          h.h2
            .attr('id', 'invite-people-title')
            .class(css(web.title))
            .children('Invite to Harbour Street'),
          h.p
            .class(css(web.subtitle))
            .children('New people get an email and join with the role you pick.'),
        ),
        avatarStack,
      );

    const chip = (c: { text: string; cid: string; reason: string | null }, i: number) => {
      const who = BlockInvitePeopleData.COLLEAGUES.find((x) => x.id === c.cid);
      const fillIndex = who === undefined ? i + 2 : BlockInvitePeopleData.COLLEAGUES.indexOf(who);
      return h.li
        .key(`chip-${i}-${c.text}`)
        .class(css(web.chip, c.reason !== null && web.chipInvalid))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.chipAvatar))
            .style({ backgroundColor: BlockInvitePeopleData.avatarFillAt(fillIndex) })
            .children(
              who === undefined
                ? (c.text[0] ?? '?').toUpperCase()
                : BlockInvitePeopleData.initialsOf(who.name),
            ),
          h.span.class(css(blockChromeWeb.truncate)).attr('title', c.text).children(c.text),
          c.reason === null
            ? ''
            : h.span.class(css(blockChromeWeb.srOnly)).children(`, ${c.reason}`),
          h.button
            .attr('type', 'button')
            .attr('aria-label', `Remove ${c.text}`)
            .class(css(web.chipRemove))
            .on('click', BlockInvitePeopleState.BlockInvitePeopleMessage.RemovedChip({ index: i }))
            .children(icon(h, { icon: X, size: 12 })),
        );
    };

    const option = (r: SuggestionRow) => {
      const disabled = r.reason !== null;
      const index = BlockInvitePeopleData.COLLEAGUES.indexOf(r.c);
      return h.li
        .key(r.c.id)
        .attr('id', `invite-opt-${r.c.id}`)
        .attr('role', 'option')
        .attr('aria-selected', model.active === r.c.id ? 'true' : 'false')
        .attr('aria-disabled', disabled ? 'true' : undefined)
        .class(
          css(
            web.option,
            disabled && web.optionDisabled,
            model.active === r.c.id && web.optionActive,
          ),
        )
        .on(
          'mousedown',
          () =>
            disabled
              ? undefined
              : BlockInvitePeopleState.BlockInvitePeopleMessage.Picked({ id: r.c.id }),
          {
            preventDefault: true,
          },
        )
        .on('pointermove', () =>
          disabled || model.active === r.c.id
            ? undefined
            : BlockInvitePeopleState.BlockInvitePeopleMessage.Hovered({ id: r.c.id }),
        )
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.optionAvatar))
            .style({ backgroundColor: BlockInvitePeopleData.avatarFillAt(index) })
            .children(BlockInvitePeopleData.initialsOf(r.c.name)),
          h.span
            .class(css(web.optionText))
            .children(
              h.span.class(css(blockChromeWeb.truncate)).children(r.c.name),
              h.span
                .class(css(blockChromeWeb.truncate, web.optionDetail))
                .children(r.reason ?? r.c.detail),
            ),
        );
    };

    const field = h.div.class(css(web.field)).children(
      h.label.attr('for', 'invite-people-input').class(css(web.label)).children('Name or email'),
      h.div.class(css(web.inputWrap)).children(
        input(h, { className: css(web.inputTall) })
          .attr('id', 'invite-people-input')
          .attr('role', 'combobox')
          .attr('aria-expanded', listOpen ? 'true' : 'false')
          .attr('aria-controls', 'invite-people-list')
          .attr('aria-autocomplete', 'list')
          .attr(
            'aria-activedescendant',
            listOpen && model.active !== '' ? `invite-opt-${model.active}` : undefined,
          )
          .attr('aria-invalid', bad > 0 ? 'true' : undefined)
          .attr('autocomplete', 'off')
          .attr('placeholder', 'Type a name, or paste addresses')
          .value(model.text)
          .on('input', ({ value }) =>
            BlockInvitePeopleState.BlockInvitePeopleMessage.Typed({ value }),
          )
          .on('focus', BlockInvitePeopleState.BlockInvitePeopleMessage.Opened())
          .on('click', BlockInvitePeopleState.BlockInvitePeopleMessage.Opened())
          .on('blur', BlockInvitePeopleState.BlockInvitePeopleMessage.Closed())
          .on('keydown', ({ key }) => BlockInvitePeopleState.BlockInvitePeopleMessage.Key({ key })),
        listOpen
          ? h.ul
              .attr('id', 'invite-people-list')
              .attr('role', 'listbox')
              .attr('aria-label', 'Colleagues')
              .class(css(web.listbox))
              .children(rows.map(option))
          : '',
      ),
      chipInfo.length === 0
        ? ''
        : h.ul
            .attr('aria-label', 'Addresses to invite')
            .class(css(web.chipList))
            .children(chipInfo.map(chip)),
      h.p
        .class(css(web.hint))
        .children(
          'Separate addresses with a comma or a new line. ',
          h.button
            .attr('type', 'button')
            .class(css(web.linkButton, blockChromeWeb.hoverInk))
            .on('click', BlockInvitePeopleState.BlockInvitePeopleMessage.PastedSample())
            .children('Paste a sample list'),
        ),
    );

    const plan = h.div.class(css(web.plan)).children(
      h.div
        .class(css(web.planTop))
        .children(
          h.span.class(css(web.planTitle)).children('Clinic plan'),
          h.span
            .class(css(web.planSeats))
            .children(
              h.span
                .class(css(web.planCount, over > 0 && web.planOver))
                .children(rollingNumber(h, { key: 'seats', text: String(total) })),
              ` of ${BlockInvitePeopleData.SEATS} seats`,
            ),
        ),
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.barTrack))
        .children(
          segment('m', model.members, BAR_COLORS.members),
          segment('p', pendingCount, BAR_COLORS.pending),
          segment('n', newCount, BAR_COLORS.added),
        ),
      h.dl
        .class(css(web.legendList))
        .children(
          legend(BAR_COLORS.members, 'Members', model.members),
          legend(BAR_COLORS.pending, 'Pending', pendingCount),
          legend(BAR_COLORS.added, 'New', newCount),
        ),
      h.div
        .attr('aria-live', 'polite')
        .children(
          over > 0
            ? h.p
                .class(css(web.errorText))
                .children(
                  icon(h, { icon: TriangleAlert, size: 16 }),
                  `${over} over the plan. Remove ${over === 1 ? 'one person' : `${over} people`} or add seats.`,
                )
            : '',
        ),
    );

    const controls = h.div.class(css(web.controls)).children(
      h.div.class(css(web.roleRow)).children(
        'Invite as',
        dropdownMenu(h, {
          key: 'invite-role',
          align: 'end',
          trigger: h.button
            .attr('type', 'button')
            .attr('aria-label', `Role for these invites: ${model.role}. Change role`)
            .class(css(web.roleTrigger, blockChromeWeb.hoverFill))
            .children(model.role, icon(h, { icon: ChevronDown, size: 14 })),
          nodes: [
            MenuNodes.menuRadioGroup(
              {
                value: model.role,
                onValueChange: (role) =>
                  BlockInvitePeopleState.BlockInvitePeopleMessage.SetRole({ role }),
              },
              ...BlockInvitePeopleData.ASSIGNABLE_ROLES.map((role) =>
                MenuNodes.menuRadioItem({ value: role }, role),
              ),
            ),
          ],
        }),
      ),
      h.div.class(css(web.actions)).children(
        button(h, {
          variant: 'outline',
          disabled: newCount === 0,
          onPress: BlockInvitePeopleState.BlockInvitePeopleMessage.Reset(),
          label: 'Reset',
        }),
        button(h, {
          disabled: newCount === 0,
          onPress: BlockInvitePeopleState.BlockInvitePeopleMessage.Sent(),
        }).children(
          icon(h, { icon: UserPlus, size: 16 }),
          newCount === 0
            ? 'Send invites'
            : `Send ${newCount} ${newCount === 1 ? 'invite' : 'invites'}`,
        ),
      ),
    );

    const body = h.div.class(css(web.body)).children(field, plan, controls);

    const pendingRow = (
      inv: { id: string; email: string; role: string; when: string },
      i: number,
    ) =>
      h.li
        .key(inv.id)
        .class(css(pendingWeb.pendingRow))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(pendingWeb.pendingAvatar))
            .style({ backgroundColor: BlockInvitePeopleData.avatarFillAt(i + 3) })
            .children(BlockInvitePeopleData.pendingInitials(inv.email)),
          h.div
            .class(css(pendingWeb.pendingInfo))
            .children(
              h.p.class(css(pendingWeb.pendingEmail, blockChromeWeb.truncate)).children(inv.email),
              h.p.class(css(pendingWeb.pendingMeta)).children(`${inv.role}, sent ${inv.when}`),
            ),
          button(h, {
            variant: 'ghost',
            onPress: BlockInvitePeopleState.BlockInvitePeopleMessage.Resent({ id: inv.id }),
            label: 'Resend',
          }).attr('aria-label', `Resend the invite to ${inv.email}`),
          h.button
            .attr('type', 'button')
            .attr('aria-label', `Revoke the invite to ${inv.email}`)
            .class(css(pendingWeb.revokeBtn, blockChromeWeb.hoverInk))
            .on('click', BlockInvitePeopleState.BlockInvitePeopleMessage.Revoked({ id: inv.id }))
            .children(icon(h, { icon: X, size: 16 })),
        );

    const pending = h.section
      .attr('aria-labelledby', 'invite-pending-title')
      .class(css(pendingWeb.pendingSection))
      .children(
        h.h3
          .attr('id', 'invite-pending-title')
          .class(css(pendingWeb.pendingTitle))
          .children(
            'Pending ',
            h.span.class(css(pendingWeb.pendingCount)).children(String(pendingCount)),
          ),
        pendingCount === 0
          ? h.p.class(css(pendingWeb.pendingEmpty)).children('No invites waiting.')
          : h.ul.class(css(pendingWeb.pendingList)).children(model.invites.map(pendingRow)),
      );

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'invite-people-title')
      .children(
        header,
        body,
        pending,
        h.p
          .attr('aria-live', 'polite')
          .class(css(pendingWeb.notice, model.notice !== '' && pendingWeb.noticePad))
          .children(model.notice),
      );
  },
});

/**
 * Invite colleagues to a workspace: suggestion combobox, address chip list,
 * seat-capacity meter, role selector and pending-invite management.
 */
export function blockInvitePeople<M>(h: Html.H<M>, options: BlockInvitePeopleOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
