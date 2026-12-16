import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockTeamMembersData from '@repo/design-system/ui/block-team-members-data';
import type { BlockTeamMembersOptions } from '@repo/design-system/ui/block-team-members-options';
import * as BlockTeamMembersState from '@repo/design-system/ui/block-team-members-state';
import type { ChipValidation } from '@repo/design-system/ui/block-team-members-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockTeamMembersWeb as web } from '@repo/design-system/ui/web/internal/block-team-members.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, Search, Trash2, UserPlus, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const MEMBER_COLOR = BlockColors.hueColors.sky.fill;
const PENDING_COLOR = BlockColors.hueColors.violet.ink;

const Control = Html.component(BlockTeamMembersState.blockTeamMembersSpec).make({
  ...BlockTeamMembersState.blockTeamMembersState,
  view: (h, model) => {
    const { memberCount, used, free, chipInfo, validCount, hasBad, over, canSend, shown } =
      BlockTeamMembersState.blockTeamMembersView(model);

    const roleMenu = (
      key: string,
      value: string,
      label: string,
      onChange: (role: string) => typeof BlockTeamMembersState.BlockTeamMembersMessage.Type,
    ) =>
      dropdownMenu(h, {
        key,
        align: 'end',
        trigger: h.button
          .attr('type', 'button')
          .attr('aria-label', label)
          .class(css(web.roleTrigger, blockChromeWeb.interactive, blockChromeWeb.hoverFill))
          .children(value, icon(h, { icon: ChevronDown, size: 14 })),
        nodes: [
          MenuNodes.menuRadioGroup(
            { value, onValueChange: onChange },
            ...BlockTeamMembersData.ASSIGNABLE_ROLES.map((role) =>
              MenuNodes.menuRadioItem({ value: role }, role),
            ),
          ),
        ],
      });

    const header = h.header.class(css(web.header)).children(
      h.div.children(
        h.h2.attr('id', 'team-members-title').class(css(blockChrome.title)).children('Members'),
        h.p
          .class(css(blockChrome.subtitle))
          .children('Manage who works in the Harbour Street workspace.'),
      ),
      h.div.class(css(web.seatBox)).children(
        h.div
          .class(css(web.seatRow))
          .children(
            h.span.children('Seats'),
            h.span
              .attr('aria-live', 'polite')
              .children(
                h.span
                  .class(css(web.seatNum))
                  .children(rollingNumber(h, { key: 'used', text: String(used) })),
                ` of ${BlockTeamMembersData.SEATS} used`,
              ),
          ),
        h.div
          .class(css(web.barTrack))
          .attr('role', 'img')
          .attr(
            'aria-label',
            `${memberCount} members and ${model.invites.length} pending invites use ${used} of ${BlockTeamMembersData.SEATS} seats`,
          )
          .children(
            h.span
              .key('m')
              .class(css(web.barPart))
              .style({
                width: `${(memberCount / BlockTeamMembersData.SEATS) * 100}%`,
                backgroundColor: MEMBER_COLOR,
              }),
            h.span
              .key('p')
              .class(css(web.barPart))
              .style({
                width: `${(model.invites.length / BlockTeamMembersData.SEATS) * 100}%`,
                backgroundColor: PENDING_COLOR,
              }),
          ),
        h.div
          .class(css(web.legendRow))
          .children(
            h.span
              .class(css(web.legendItem))
              .children(
                h.span.class(css(web.legendDot)).style({ backgroundColor: MEMBER_COLOR }),
                `${memberCount} members`,
              ),
            h.span
              .class(css(web.legendItem))
              .children(
                h.span.class(css(web.legendDot)).style({ backgroundColor: PENDING_COLOR }),
                `${model.invites.length} pending`,
              ),
          ),
      ),
    );

    const chipNode = (c: ChipValidation, i: number) =>
      h.li
        .key(`chip-${i}-${c.text}`)
        .class(css(web.chip, c.reason !== null && web.chipBad))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.chipAvatar))
            .style({ backgroundColor: BlockTeamMembersData.hueAt(i) })
            .children((c.text[0] ?? '?').toUpperCase()),
          h.span
            .class(css(blockChromeWeb.truncate))
            .attr('title', c.reason ?? c.text)
            .children(c.text),
          c.reason === null
            ? ''
            : h.span.class(css(blockChromeWeb.srOnly)).children(`, ${c.reason}`),
          h.button
            .attr('type', 'button')
            .attr('aria-label', `Remove ${c.text}`)
            .class(css(web.chipRemove, blockChromeWeb.interactive, blockChromeWeb.hoverInk))
            .on('click', BlockTeamMembersState.BlockTeamMembersMessage.RemovedChip({ index: i }))
            .children(icon(h, { icon: X, size: 12 })),
        );

    let inviteHint = h.p
      .attr('id', 'team-invite-hint')
      .class(css(web.hintText))
      .children('Separate addresses with a comma or press Enter. Invites expire after 7 days.');
    if (over) {
      inviteHint = h.p
        .attr('role', 'alert')
        .class(css(web.hintText, web.hintError))
        .children(
          `Only ${free} ${free === 1 ? 'seat is' : 'seats are'} free. Remove ${validCount - free} or add seats to the plan.`,
        );
    } else if (model.notice !== null && model.chips.length === 0) {
      inviteHint = h.p
        .attr('role', 'status')
        .attr('id', 'team-invite-hint')
        .class(css(web.hintText, web.hintSuccess))
        .children(model.notice);
    }

    const inviteBox = h.section
      .attr('aria-labelledby', 'team-invite-title')
      .class(css(web.section))
      .children(
        h.h3.attr('id', 'team-invite-title').class(css(web.sectionTitle)).children('Invite people'),
        h.div.class(css(web.inviteRow)).children(
          h.div.class(css(web.flex1)).children(
            input(h, {})
              .attr('type', 'email')
              .attr('aria-label', 'Email addresses')
              .attr('placeholder', 'name@harbourstreet.clinic')
              .attr('autocomplete', 'off')
              .attr('aria-invalid', hasBad || over ? 'true' : undefined)
              .attr('aria-describedby', 'team-invite-hint')
              .value(model.text)
              .on('input', ({ value }) =>
                BlockTeamMembersState.BlockTeamMembersMessage.TypedInvite({ value }),
              )
              .on(
                'keydown',
                ({ key }: { readonly key: string }) =>
                  BlockTeamMembersState.BlockTeamMembersMessage.InviteKey({ key }),
                {
                  preventDefault: false,
                },
              )
              .on('blur', BlockTeamMembersState.BlockTeamMembersMessage.BlurredInvite()),
          ),
          roleMenu(
            'invite-role',
            model.inviteRole,
            `Role for new invites: ${model.inviteRole}. Change role`,
            (role) => BlockTeamMembersState.BlockTeamMembersMessage.SetInviteRole({ role }),
          ),
          button(h, {
            className: css(blockChrome.semibold),
            disabled: !canSend,
            onPress: BlockTeamMembersState.BlockTeamMembersMessage.SentInvites(),
          }).children(icon(h, { icon: UserPlus, size: 16 }), 'Send invites'),
        ),
        chipInfo.length === 0
          ? ''
          : h.ul
              .attr('aria-label', 'Addresses to invite')
              .class(css(web.chipList))
              .children(chipInfo.map(chipNode)),
        inviteHint,
      );

    const memberRow = (m: { readonly id: string; readonly role: string }) => {
      const t = BlockTeamMembersData.TEAM.find((x) => x.id === m.id);
      if (!t) {
        return '';
      }
      const index = BlockTeamMembersData.TEAM.indexOf(t);
      const owner = m.role === 'Owner';
      const removing = model.removing === m.id;
      return h.li
        .key(m.id)
        .class(css(web.row))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.avatar))
            .style({ backgroundColor: BlockTeamMembersData.hueAt(index) })
            .children(BlockTeamMembersData.initialsOf(t.name)),
          h.div
            .class(css(web.flex1))
            .children(
              h.p
                .class(css(web.rowName))
                .children(
                  t.name,
                  owner ? h.span.class(css(web.mutedWeight)).children(' (you)') : '',
                ),
              h.p
                .class(css(web.rowSub, blockChromeWeb.truncate))
                .children(BlockTeamMembersData.emailFor(t.name)),
            ),
          removing
            ? h.div.class(css(web.removingRow)).children(
                h.span
                  .class(css(web.hintText))
                  .attr('role', 'status')
                  .children('Removing in a moment'),
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  className: css(blockChrome.semibold),
                  onPress: BlockTeamMembersState.BlockTeamMembersMessage.UndoRemove(),
                  label: 'Undo',
                }),
              )
            : h.div.class(css(web.rowActions)).children(
                h.span.class(css(web.seenText)).children(t.seen),
                owner
                  ? h.span.class(css(web.ownerText)).children('Owner')
                  : h.div.class(css(web.roleSlot)).children(
                      roleMenu(
                        `role-${m.id}`,
                        m.role,
                        `${t.name}: ${m.role}. Change role`,
                        (role) =>
                          BlockTeamMembersState.BlockTeamMembersMessage.SetRole({
                            id: m.id,
                            role,
                          }),
                      ),
                    ),
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove ${t.name}`)
                  .attr('disabled', owner ? '' : undefined)
                  .class(
                    css(
                      web.iconBtn,
                      blockChromeWeb.interactive,
                      !owner && blockChromeWeb.hoverInk,
                      owner && web.iconBtnDisabled,
                    ),
                  )
                  .on('click', BlockTeamMembersState.BlockTeamMembersMessage.Removed({ id: m.id }))
                  .children(icon(h, { icon: Trash2, size: 16 })),
              ),
        );
    };

    const team = h.section
      .attr('aria-labelledby', 'team-list-title')
      .class(css(web.teamSection))
      .children(
        h.div.class(css(web.teamHeader)).children(
          h.h3
            .attr('id', 'team-list-title')
            .class(css(web.sectionTitle))
            .children('Team ', h.span.class(css(web.mutedWeight)).children(String(memberCount))),
          h.div.class(css(web.searchWrap)).children(
            icon(h, { icon: Search, size: 16 }),
            input(h, { className: css(web.searchInput) })
              .attr('type', 'search')
              .attr('aria-label', 'Search members')
              .attr('placeholder', 'Search by name or email')
              .value(model.search)
              .on('input', ({ value }) =>
                BlockTeamMembersState.BlockTeamMembersMessage.Searched({ value }),
              ),
          ),
        ),
        shown.length === 0
          ? h.p
              .class(css(web.emptyText))
              .attr('role', 'status')
              .children(`Nobody matches “${model.search.trim()}”.`)
          : h.ul.attr('aria-label', 'Members').class(css(web.list)).children(shown.map(memberRow)),
      );

    const pendingRow = (
      inv: {
        readonly id: string;
        readonly email: string;
        readonly role: string;
        readonly when: string;
      },
      i: number,
    ) =>
      h.li
        .key(inv.id)
        .class(css(web.row))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.pendingAvatar))
            .style({ backgroundColor: BlockTeamMembersData.hueAt(i + 3) })
            .children((inv.email[0] ?? '?').toUpperCase() + (inv.id === 'kwame' ? 'A' : '')),
          h.div
            .class(css(web.flex1))
            .children(
              h.p.class(css(web.rowName, blockChromeWeb.truncate)).children(inv.email),
              h.p.class(css(web.rowSub)).children(`${inv.role}, sent ${inv.when}`),
            ),
          button(h, {
            variant: 'ghost',
            className: css(blockChrome.semibold),
            onPress: BlockTeamMembersState.BlockTeamMembersMessage.Resent({ id: inv.id }),
          })
            .attr('aria-label', `Resend the invite to ${inv.email}`)
            .children('Resend'),
          h.button
            .attr('type', 'button')
            .attr('aria-label', `Revoke the invite to ${inv.email}`)
            .class(css(web.iconBtn, blockChromeWeb.interactive, blockChromeWeb.hoverInk))
            .on('click', BlockTeamMembersState.BlockTeamMembersMessage.Revoked({ id: inv.id }))
            .children(icon(h, { icon: X, size: 16 })),
        );

    const pending =
      model.invites.length === 0
        ? ''
        : h.section
            .attr('aria-labelledby', 'team-pending-title')
            .class(css(web.pendingSection))
            .children(
              h.h3
                .attr('id', 'team-pending-title')
                .class(css(web.pendingTitle))
                .children(
                  'Pending invites ',
                  h.span.class(css(web.mutedWeight)).children(String(model.invites.length)),
                ),
              h.ul.class(css(web.list)).children(model.invites.map(pendingRow)),
            );

    return h.section
      .class(css(blockChrome.card), h.props.className)
      .attr('aria-labelledby', 'team-members-title')
      .children(header, inviteBox, team, pending);
  },
});

/** Workspace team member management: invite chips, seat meter, role menu, search and undoable removal. */
export function blockTeamMembers<M>(h: Html.H<M>, options: BlockTeamMembersOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
