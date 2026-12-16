import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array, Option } from 'effect';
import { CheckCircle2, CircleAlert, LogIn, LogOut, UserPlus } from 'lucide';

function nativeAccountStatusCard(h: NativeFondH, model: FondModelType) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;

  const body = () => {
    if (model.accountLoading) {
      return h.view
        .style({ gap })
        .children(skeleton(h, { height: 4, width: 40 }), skeleton(h, { height: 3, width: 56 }));
    }

    if (Option.isSome(model.accountUser)) {
      const user = model.accountUser.value;
      return h.view.style({ gap }).children(
        h.view
          .style({ gap: NativeTokens.nativeMetrics.spacing })
          .children(text(h).children(user.name), Typography.muted(h).children(user.email)),
        Confirm.confirmActionButton(h, {
          key: 'confirm-sign-out',
          label: 'Sign out',
          variant: 'secondary',
          size: 'sm',
          icon: LogOut,
          loading: model.signingOut,
          loadingLabel: 'Signing out',
          disabled: model.signingOut,
          title: 'Sign out?',
          description: 'You will need to sign in again to sync your household on this device.',
          confirmLabel: 'Sign out',
          onConfirm: Messages.FondMessage.ClickedSignOut(),
        }),
      );
    }

    return h.view.style({ gap }).children(
      badge(h, { label: 'Not signed in', variant: 'outline' }),
      Typography.muted(h).children(
        'Sign in to sync your pantry, Blueprint and meal ballot across devices.',
      ),
      button(h, {
        label: 'Sign in',
        variant: 'secondary',
        size: 'sm',
        icon: LogIn,
        onPress: Messages.FondMessage.ClickedSignIn(),
      }),
    );
  };

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view
      .style({ gap })
      .children(
        Typography.h4(h).children('Signed-in account'),
        Typography.muted(h).children(
          'Your session controls cloud sync and shared household access.',
        ),
        body(),
      ),
  );
}

function nativeHouseholdSharingCard(h: NativeFondH, model: FondModelType) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const sectionGap = NativeTokens.nativeMetrics.spacing * 3;

  const sharingDetails = () => {
    if (model.accountLoading) {
      return h.view
        .style({ gap })
        .children(skeleton(h, { height: 5, width: 44 }), skeleton(h, { height: 3, width: 64 }));
    }

    if (Option.isNone(model.householdInfo)) {
      return Typography.muted(h).children(
        'Sign in to view your household invite code and linked accounts.',
      );
    }

    const household = model.householdInfo.value;
    return h.view.style({ gap: sectionGap }).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap,
        })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0, gap: NativeTokens.nativeMetrics.spacing })
            .children(
              Typography.muted(h).children('Household invite code'),
              Typography.inlineCode(h).children(household.inviteCode),
            ),
          copyButton(h, {
            key: 'native-fond-household-invite-copy',
            value: household.inviteCode,
            label: 'Copy invite code',
            labels: { copied: 'Copied invite code' },
          }),
        ),
      Array.isReadonlyArrayNonEmpty(household.members) &&
        h.view.style({ gap }).children(
          Typography.muted(h).children('Household accounts'),
          NativeList.list(h).children(
            household.members.map((member) =>
              NativeList.listItem(h)
                .key(`native-household-member-${member.id}`)
                .children(
                  h.view
                    .style({ flex: 1, minWidth: 0, gap: NativeTokens.nativeMetrics.spacing })
                    .children(
                      text(h).children(member.name),
                      Typography.muted(h).children(member.email),
                    ),
                ),
            ),
          ),
        ),
    );
  };

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: sectionGap }).children(
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing })
        .children(
          Typography.h4(h).children('Household sharing'),
          Typography.muted(h).children(
            'Share your invite code with a partner, or join an existing household to share one kitchen.',
          ),
        ),
      sharingDetails(),
      Option.isSome(model.accountUser) &&
        h.view.style({ gap }).children(
          Typography.h4(h).children('Join another household'),
          field(h, {
            htmlFor: 'native-fond-invite-code',
            label: 'Invite code',
            description: 'Enter a FOND-XXXXXX code shared by another household.',
            disabled: model.joiningHousehold,
            children: textField(h, {
              label: 'FOND-XXXXXX',
              value: model.inviteCodeDraft,
              disabled: model.joiningHousehold,
              autoCapitalize: 'characters',
              autoCorrect: false,
              returnKeyType: 'done',
              onSubmit: () => Messages.FondMessage.SubmittedJoinHousehold(),
              onUpdate: (value) => Messages.FondMessage.UpdatedInviteCodeDraft({ value }),
            }),
          }),
          model.joinHouseholdError !== null &&
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              title: 'Could not join household',
              description: model.joinHouseholdError,
            }),
          model.joinHouseholdSuccess !== null &&
            NativeAlert.alert(h, {
              variant: 'default',
              tone: 'accent',
              size: 'sm',
              icon: CheckCircle2,
              title: 'Household updated',
              description: model.joinHouseholdSuccess,
            }),
          button(h, {
            label: 'Join household',
            variant: 'primary',
            size: 'sm',
            loading: model.joiningHousehold,
            loadingLabel: 'Joining',
            disabled: model.joiningHousehold || model.inviteCodeDraft.trim().length === 0,
            onPress: Messages.FondMessage.SubmittedJoinHousehold(),
          }),
        ),
    ),
  );
}

function nativeAddMemberForm(h: NativeFondH, model: FondModelType) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const memberError = model.memberError ?? model.memberFormError;
  return h.view.style({ gap }).children(
    Typography.h4(h).children('Add household member'),
    memberError !== null &&
      NativeAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: 'Could not save member',
        description: memberError,
      }),
    field(h, {
      htmlFor: 'native-fond-member-name',
      label: 'Name',
      children: textField(h, {
        label: 'Member name',
        value: model.newMemberName,
        autoCapitalize: 'words',
        returnKeyType: 'next',
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberName({ value }),
      }),
    }),
    field(h, {
      htmlFor: 'native-fond-member-kcal',
      label: 'Daily calories',
      children: textField(h, {
        label: 'Daily calories',
        keyboardType: 'number-pad',
        returnKeyType: 'next',
        value: model.newMemberKcal,
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberKcal({ value }),
      }),
    }),
    field(h, {
      htmlFor: 'native-fond-member-protein',
      label: 'Daily protein (g)',
      children: textField(h, {
        label: 'Daily protein (g)',
        keyboardType: 'number-pad',
        returnKeyType: 'done',
        onSubmit: () => Messages.FondMessage.SubmittedNewMember(),
        value: model.newMemberProtein,
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberProtein({ value }),
      }),
    }),
    h.view.style({ flexDirection: 'row', gap }).children(
      button(h, {
        label: 'Cancel',
        variant: 'ghost',
        size: 'sm',
        onPress: Messages.FondMessage.ToggledAddMember({ open: false }),
      }),
      button(h, {
        label: 'Save member',
        variant: 'secondary',
        size: 'sm',
        onPress: Messages.FondMessage.SubmittedNewMember(),
      }),
    ),
  );
}

function nativeHouseholdProfilesCard(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const { activeProfile } = state;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap }).children(
      Typography.h4(h).children('Household profiles'),
      Typography.muted(h).children(
        'Choose which Blueprint profile is active for Today, Meals and Train.',
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap }).children(
        Array.isReadonlyArrayNonEmpty(state.profiles)
          ? state.profiles.map((profile) =>
              button(h, {
                label: profile.name,
                variant: profile.id === state.activeProfileId ? 'secondary' : 'outline',
                size: 'sm',
                onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
              }),
            )
          : badge(h, { label: 'Household', variant: 'outline' }),
        button(h, {
          label: 'Add member',
          variant: 'ghost',
          size: 'sm',
          icon: UserPlus,
          onPress: Messages.FondMessage.ToggledAddMember({ open: !model.addingMember }),
        }),
      ),
      activeProfile !== null &&
        Typography.muted(h).children(
          `Active: ${activeProfile.name} · ${activeProfile.kcalTarget} kcal · ${activeProfile.proteinTarget} g protein`,
        ),
      model.addingMember && nativeAddMemberForm(h, model),
    ),
  );
}

export function nativeAccountPanel(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  return h.view
    .style({ gap })
    .children(
      nativeAccountStatusCard(h, model),
      nativeHouseholdSharingCard(h, model),
      nativeHouseholdProfilesCard(h, model, state),
    );
}
