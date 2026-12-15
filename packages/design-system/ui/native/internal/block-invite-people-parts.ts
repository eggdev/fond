import { Pressable } from '@effect/ui-native/kit';
import * as BlockInvitePeopleData from '@repo/design-system/ui/block-invite-people-data';
import * as BlockInvitePeopleState from '@repo/design-system/ui/block-invite-people-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { X } from 'lucide';

export type PendingInviteItem = {
  readonly id: string;
  readonly email: string;
  readonly role: string;
  readonly when: string;
};

export function renderNativeInviteHeader(
  h: ThemedH<typeof BlockInvitePeopleState.BlockInvitePeopleMessage.Type>,
  members: number,
  teamAvatars: ReadonlyArray<{ readonly id: string; readonly name: string }>,
  initials: (name: string) => string,
) {
  const { theme } = h.reads;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'column', minWidth: 0, flexShrink: 1 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 16,
            lineHeight: 24,
            fontWeight: '600',
            color: theme.fg,
          })
          .children('Invite to Harbour Street'),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            lineHeight: 20,
            color: theme.fgMuted,
          })
          .children('New people get an email and join with the role you pick.'),
      ),
      h.view
        .prop('accessible', true)
        .prop('accessibilityLabel', `${members} people on the team`)
        .style({ flexDirection: 'row', alignItems: 'center', flexShrink: 0 })
        .children(
          ...teamAvatars.map((t, i) =>
            h.view
              .key(t.id)
              .style({
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: nativeColor(BlockInvitePeopleData.avatarFillAt(i)),
                borderWidth: 2,
                borderColor: theme.surface,
                marginLeft: i > 0 ? -8 : 0,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 10,
                    fontWeight: '600',
                    color: '#ffffff',
                  })
                  .children(initials(t.name)),
              ),
          ),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              lineHeight: 16,
              color: theme.fgMuted,
              marginLeft: 4,
            })
            .children(`+${Math.max(0, members - 5)}`),
        ),
    );
}

export function renderNativeInvitePendingSection(
  h: ThemedH<typeof BlockInvitePeopleState.BlockInvitePeopleMessage.Type>,
  invites: ReadonlyArray<PendingInviteItem>,
) {
  const { theme } = h.reads;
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

  const pendingRow = (inv: PendingInviteItem, i: number) =>
    h.view
      .key(inv.id)
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 8,
      })
      .children(
        h.view
          .style({
            width: 28,
            height: 28,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: nativeColor(BlockInvitePeopleData.avatarFillAt(i + 3)),
            opacity: 0.7,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 10,
                fontWeight: '600',
                color: '#ffffff',
              })
              .children(BlockInvitePeopleData.pendingInitials(inv.email)),
          ),
        h.view
          .style({ flex: 1, minWidth: 0 })
          .children(
            h.text.style(bodyText).children(inv.email),
            h.text.style(smallMuted).children(`${inv.role}, sent ${inv.when}`),
          ),
        button(h, {
          variant: 'ghost',
          onPress: BlockInvitePeopleState.BlockInvitePeopleMessage.Resent({ id: inv.id }),
          label: 'Resend',
        }).prop('accessibilityLabel', `Resend the invite to ${inv.email}`),
        Pressable(h, {
          onPress: BlockInvitePeopleState.BlockInvitePeopleMessage.Revoked({ id: inv.id }),
          props: { hitSlop: 6 },
        })
          .prop('accessible', true)
          .prop('accessibilityLabel', `Revoke the invite to ${inv.email}`)
          .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
      );

  return h.view
    .style({
      borderWidth: 0,
      borderTopWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      paddingVertical: 16,
      gap: 8,
    })
    .children(
      h.text
        .style({ ...bodyText, fontWeight: '500', paddingHorizontal: 20 })
        .children(`Pending ${invites.length}`),
      invites.length === 0
        ? h.text.style({ ...mutedText, paddingHorizontal: 20 }).children('No invites waiting.')
        : h.view.children(invites.map(pendingRow)),
    );
}
