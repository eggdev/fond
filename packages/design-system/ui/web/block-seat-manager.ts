import type { BlockSeatManagerOptions } from '@repo/design-system/ui/block-seat-manager-options';
import * as BlockSeatManagerState from '@repo/design-system/ui/block-seat-manager-state';
import type { SeatInvite } from '@repo/design-system/ui/block-seat-manager-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { avatar } from '@repo/design-system/ui/web/avatar';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSeatManagerWeb as web } from '@repo/design-system/ui/web/internal/block-seat-manager.stylex';
import { numberInput } from '@repo/design-system/ui/web/number-input';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Mail } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(BlockSeatManagerState.blockSeatManagerSpec).make({
  ...BlockSeatManagerState.blockSeatManagerState,
  view: (h, model) => {
    const invited = model.invites.length;
    const used = BlockSeatManagerState.MEMBERS + invited;
    const open = Math.max(0, model.paid - used);
    const charge = BlockSeatManagerState.seatCharge(model.paid, model.target);
    const changed = model.target !== model.paid;
    const diff = model.target - model.paid;

    const chipStyle = (i: number) => {
      if (i < BlockSeatManagerState.MEMBERS) {
        return web.chipMember;
      }
      if (i < used) {
        return web.chipInvited;
      }
      return web.chipOpen;
    };

    const chips = globalThis.Array.from({ length: model.paid }, (_, i) =>
      h.span.key(`chip-${i}`).class(css(web.chip, chipStyle(i))),
    );

    const legend = (dotStyle: stylex.StyleXStyles, label: string) =>
      h.span.class(css(web.legendItem)).children(h.span.class(css(web.legendDot, dotStyle)), label);

    const dueRow = h.div.class(css(web.dueRow)).children(
      h.div.children(
        h.p.class(css(web.mutedP)).children('Due today'),
        h.p
          .class(css(web.seatHint))
          .children(
            `Prorated for ${BlockSeatManagerState.DAYS_LEFT} of ${BlockSeatManagerState.DAYS_IN_PERIOD} days`,
          ),
      ),
      h.p
        .class(css(web.amountP, blockChromeWeb.tabular))
        .attr('aria-live', 'polite')
        .children(
          rollingNumber(h, { key: 'due-today', text: BlockSeatManagerState.usd(charge.dueToday) }),
        ),
    );

    const fromRow = h.div.class(css(web.fromRow)).children(
      h.span.class(css(web.mutedP)).children('From Dec 1'),
      h.span.class(css(blockChromeWeb.tabular)).children(
        h.span.class(css(web.amountP)).children(
          rollingNumber(h, {
            key: 'monthly',
            text: BlockSeatManagerState.usd(charge.monthly),
          }),
        ),
        h.span.class(css(web.mutedP)).children(' a month'),
      ),
    );

    const review = model.reviewing
      ? h.div
          .class(css(web.reviewBox))
          .attr('role', 'group')
          .attr('aria-label', 'Review seat change')
          .children(
            h.p
              .class(css(web.reviewText))
              .children(
                diff > 0
                  ? `Add ${diff} ${diff === 1 ? 'seat' : 'seats'} for ${BlockSeatManagerState.usd(charge.dueToday)} today, then ${BlockSeatManagerState.usd(charge.monthly)} a month from Dec 1.`
                  : `Remove ${-diff} ${diff === -1 ? 'seat' : 'seats'}. You keep them until Dec 1, then pay ${BlockSeatManagerState.usd(charge.monthly)} a month.`,
              ),
            h.div.class(css(web.endRow)).children(
              button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: BlockSeatManagerState.BlockSeatManagerMessage.Cancelled(),
              }).children('Back'),
              button(h, {
                size: 'sm',
                onPress: BlockSeatManagerState.BlockSeatManagerMessage.Confirmed(),
              }).children('Confirm change'),
            ),
          )
      : '';

    const inviteRow = (inv: SeatInvite) => {
      const sent = model.resent.includes(inv.id);
      return h.li
        .key(inv.id)
        .class(css(web.inviteRow))
        .children(
          h.span.class(css(web.inviteBadge)).children(icon(h, { icon: Mail, size: 14 })),
          h.div
            .class(css(web.inviteCopy))
            .children(
              h.p.class(css(web.inviteEmail, blockChromeWeb.truncate)).children(inv.email),
              h.p.class(css(web.seatHint)).children(`Invited by ${inv.by}, ${inv.when}`),
            ),
          button(h, {
            variant: 'ghost',
            disabled: sent,
            className: css(web.ghostFg),
            onPress: BlockSeatManagerState.BlockSeatManagerMessage.Resent({ id: inv.id }),
          })
            .attr('aria-label', `Resend invite to ${inv.email}`)
            .children(sent ? 'Sent' : 'Resend'),
          button(h, {
            variant: 'ghost',
            className: css(web.ghostFg),
            onPress: BlockSeatManagerState.BlockSeatManagerMessage.Revoked({ id: inv.id }),
          })
            .attr('aria-label', `Revoke invite for ${inv.email}`)
            .children('Revoke'),
        );
    };

    return h.section
      .class(css(blockChrome.card, web.card), h.props.className)
      .attr('aria-labelledby', 'seat-manager-title')
      .children(
        h.header.children(
          h.h2.attr('id', 'seat-manager-title').class(css(web.headerTitle)).children('Seats'),
          h.p
            .class(css(web.headerSub))
            .children(
              `Harbour Street Clinic, Practice plan, $${BlockSeatManagerState.SEAT_PRICE} a seat a month, renews Dec 1`,
            ),
        ),
        h.div.class(css(web.col3)).children(
          h.div.class(css(web.between)).children(
            h.div.class(css(web.avatarRow)).children(
              h.div
                .class(css(web.avatarList))
                .attr('role', 'list')
                .attr('aria-label', 'Team members')
                .children(
                  BlockSeatManagerState.PEOPLE.slice(0, 5).map((p, i) =>
                    h.div
                      .key(`person-${p}`)
                      .class(css(web.avatarWrap, i > 0 && web.avatarOverlap))
                      .attr('role', 'listitem')
                      .children(
                        avatar(h, {
                          key: `seat-person-${p}`,
                          view: (a) =>
                            a.root({ className: css(web.avatarRoot) }).children(
                              a
                                .fallback({ className: css(web.avatarFallback) })
                                ?.style({
                                  backgroundColor:
                                    BlockSeatManagerState.AVATAR_COLORS[
                                      i % BlockSeatManagerState.AVATAR_COLORS.length
                                    ],
                                })
                                .children(p),
                            ),
                        }),
                      ),
                  ),
                ),
              h.span
                .class(css(web.extraCount))
                .children(`+${BlockSeatManagerState.PEOPLE.length - 5}`),
            ),
            h.p
              .class(css(web.usedText))
              .attr('aria-live', 'polite')
              .children(
                h.span.class(css(web.usedStrong)).children(`${used} of ${model.paid}`),
                ' seats used',
              ),
          ),
          h.div
            .class(css(web.chipsRow))
            .attr('role', 'img')
            .attr(
              'aria-label',
              `${BlockSeatManagerState.MEMBERS} members, ${invited} invited, ${open} open`,
            )
            .children(chips),
          h.div
            .class(css(web.legendRow))
            .children(
              legend(web.chipMember, `${BlockSeatManagerState.MEMBERS} members`),
              legend(web.chipInvited, `${invited} invited`),
              legend(web.chipOpen, `${open} open`),
            ),
        ),
        separator(h),
        h.div.class(css(web.col4)).children(
          h.div.class(css(web.between)).children(
            h.div.children(
              h.label
                .attr('for', 'seat-manager-seats')
                .class(css(web.seatLabel))
                .children('Seats on the plan'),
              h.p.class(css(web.seatHint)).children(`${model.paid} seats paid for now`),
            ),
            numberInput(h, {
              value: model.target,
              min: used,
              max: BlockSeatManagerState.MAX_SEATS,
              variant: 'pill',
              className: css(web.seatInput),
              decrementLabel: 'Fewer seats',
              incrementLabel: 'More seats',
              attrs: { id: 'seat-manager-seats' },
              onChange: (seats) =>
                BlockSeatManagerState.BlockSeatManagerMessage.ChangedSeats({ seats }),
            }),
          ),
          dueRow,
          fromRow,
          review,
          model.notice === null
            ? ''
            : h.p.class(css(web.noticeText)).attr('role', 'status').children(model.notice),
          h.div.class(css(web.endRow)).children(
            button(h, {
              variant: 'ghost',
              disabled: !changed,
              onPress: BlockSeatManagerState.BlockSeatManagerMessage.Reset(),
            }).children('Reset'),
            button(h, {
              disabled: !changed || model.reviewing,
              onPress: BlockSeatManagerState.BlockSeatManagerMessage.Reviewed(),
            }).children('Review change'),
          ),
        ),
        separator(h),
        h.div
          .class(css(web.col3))
          .children(
            h.h3
              .class(css(web.invitesTitle))
              .children(
                'Pending invites ',
                h.span.class(css(web.invitesCount)).children(String(invited)),
              ),
            invited === 0
              ? h.p.class(css(web.mutedP)).children('No pending invites.')
              : h.ul.class(css(web.inviteList)).children(model.invites.map(inviteRow)),
          ),
      );
  },
});

export function blockSeatManager<M>(h: Html.H<M>, options: BlockSeatManagerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
