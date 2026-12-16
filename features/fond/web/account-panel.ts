import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ProfileEditorDialog from '@features/fond/web/profile-editor-dialog';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { AppearanceMode, WeightUnit } from '@repo/fond/ui/health-bridge';
import { Array, Option } from 'effect';
import type { Html } from 'effect/ui/html';
import { CheckCircle2, CircleAlert, LogIn, LogOut, Pencil, Share2, UserPlus } from 'lucide';

type FondH = Html.H<FondMessageType>;

const APPEARANCE_MODES: ReadonlyArray<readonly [AppearanceMode, string]> = [
  ['system', 'System'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

const WEIGHT_UNITS: ReadonlyArray<readonly [WeightUnit, string]> = [
  ['lb', 'Pounds (lb)'],
  ['kg', 'Kilograms (kg)'],
];

function accountStatusCard(h: FondH, model: FondModelType) {
  const body = () => {
    if (model.accountLoading) {
      return h.div
        .attr('role', 'status')
        .attr('aria-label', 'Account details')
        .class('flex flex-col gap-2')
        .children(skeleton(h, { height: 4, width: 40 }), skeleton(h, { height: 3, width: 56 }));
    }

    if (Option.isSome(model.accountUser)) {
      const user = model.accountUser.value;
      return h.div.class('flex flex-wrap items-center justify-between gap-3').children(
        h.div
          .class('flex min-w-0 flex-col gap-0.5')
          .children(
            h.span.class('text-label font-medium text-fg').children(user.name),
            h.span.class('break-all text-caption text-fg-muted').children(user.email),
          ),
        button(h, {
          label: 'Sign out',
          variant: 'secondary',
          size: 'sm',
          icon: LogOut,
          loading: model.signingOut,
          loadingLabel: 'Signing out',
          disabled: model.signingOut,
          onPress: Messages.FondMessage.ClickedSignOut(),
        }),
      );
    }

    return h.div.class('flex flex-wrap items-center justify-between gap-3').children(
      h.div
        .class('flex flex-col gap-1')
        .children(
          badge(h, { label: 'Not signed in', variant: 'outline' }),
          Typography.muted(h).children(
            'Sign in to sync your private vitals and shared kitchen across devices.',
          ),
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

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Signed-in account',
        description: 'Your session separates private health metrics from shared kitchen data.',
      }),
      body(),
    ),
  );
}

function appleHealthCard(h: FondH, model: FondModelType) {
  let statusBadge = 'Syncs from iPhone app';
  if (model.healthAvailable) {
    statusBadge = model.healthAuthorized ? 'Connected on iOS' : 'Ready to connect';
  }

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: 'Apple Health',
          description: 'Personal vitals and workouts stay private to your account.',
        }),
        badge(h, {
          label: statusBadge,
          dot: model.healthAuthorized,
          variant: model.healthAuthorized ? 'default' : 'outline',
          size: 'sm',
        }),
      ),
      model.healthAvailable
        ? h.div.class('flex flex-wrap items-center justify-between gap-2').children(
            Typography.muted(h).children(
              model.healthAuthorized
                ? 'Sync trailing 7 days of weight, steps, sleep, water, HR, and HRV.'
                : 'Connect Apple Health to read vitals and log meals & workouts.',
            ),
            button(h, {
              label: model.healthAuthorized ? 'Sync last 7 days' : 'Connect Apple Health',
              variant: 'secondary',
              size: 'sm',
              loading: model.syncingHealth,
              loadingLabel: 'Syncing',
              onPress: Messages.FondMessage.RequestedHealthSync({
                requestAccess: !model.healthAuthorized,
              }),
            }),
          )
        : Typography.muted(h).children(
            'Open Fond on iPhone to connect Apple Health. Synced vitals appear automatically on your Today screen here.',
          ),
      model.healthSyncError !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Health sync issue',
          description: model.healthSyncError,
        }),
      model.healthSyncBanner !== null &&
        WebAlert.alert(h, {
          tone: 'accent',
          size: 'sm',
          icon: CheckCircle2,
          title: 'Apple Health synced',
          description: model.healthSyncBanner,
        }),
    ),
  );
}

function preferencesCard(h: FondH, model: FondModelType) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Preferences',
        description: 'Choose your appearance theme and weight display unit.',
      }),
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        h.span.class('text-label text-fg').children('Appearance'),
        h.div.class('flex flex-wrap gap-1.5').children(
          APPEARANCE_MODES.map(([mode, label]) =>
            button(h, {
              label,
              variant: model.appearance === mode ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.SelectedAppearance({ mode }),
            }).attr('aria-pressed', model.appearance === mode ? 'true' : 'false'),
          ),
        ),
      ),
      h.div
        .class('flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3')
        .children(
          h.span.class('text-label text-fg').children('Weight unit'),
          h.div.class('flex flex-wrap gap-1.5').children(
            WEIGHT_UNITS.map(([unit, label]) =>
              button(h, {
                label,
                variant: model.weightUnit === unit ? 'secondary' : 'outline',
                size: 'sm',
                onPress: Messages.FondMessage.SelectedWeightUnit({ unit }),
              }).attr('aria-pressed', model.weightUnit === unit ? 'true' : 'false'),
            ),
          ),
        ),
    ),
  );
}

function householdSharingCard(h: FondH, model: FondModelType) {
  const sharingDetails = () => {
    if (model.accountLoading) {
      return h.div
        .attr('role', 'status')
        .attr('aria-label', 'Household sharing details')
        .class('flex flex-col gap-2')
        .children(skeleton(h, { height: 5, width: 44 }), skeleton(h, { height: 3, width: 64 }));
    }

    if (Option.isNone(model.householdInfo)) {
      return Typography.muted(h).children(
        'Sign in to view your household invite code and linked accounts.',
      );
    }

    const household = model.householdInfo.value;
    return h.div.class('flex flex-col gap-3').children(
      h.div
        .class(
          'flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-press px-3 py-2',
        )
        .children(
          h.div
            .class('flex flex-col gap-0.5')
            .children(
              h.span.class('text-caption text-fg-muted').children('Household invite code'),
              h.span
                .class('font-mono text-label font-medium text-fg tabular-nums')
                .children(household.inviteCode),
            ),
          h.div.class('flex flex-wrap items-center gap-1.5').children(
            copyButton(h, {
              key: 'fond-household-invite-copy',
              value: household.inviteCode,
              label: 'Copy invite code',
              labels: { copied: 'Copied invite code' },
            }),
            button(h, {
              label: 'Share',
              variant: 'secondary',
              size: 'sm',
              icon: Share2,
              onPress: Messages.FondMessage.ClickedShareInvite({
                inviteCode: household.inviteCode,
              }),
            }),
          ),
        ),
      model.shareBanner !== null && Typography.muted(h).children(model.shareBanner),
      Array.isReadonlyArrayNonEmpty(household.members) &&
        h.div.class('flex flex-col gap-1.5').children(
          h.span.class('text-caption text-fg-muted').children('Household accounts'),
          WebList.list(h)
            .attr('aria-label', 'Household accounts')
            .children(
              household.members.map((member) =>
                WebList.listItem(h)
                  .key(`household-member-${member.id}`)
                  .children(
                    h.div
                      .class(
                        'flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-2',
                      )
                      .children(
                        h.span.class('text-label text-fg').children(member.name),
                        h.span.class('break-all text-caption text-fg-muted').children(member.email),
                      ),
                  ),
              ),
            ),
        ),
    );
  };

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-4').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Household sharing',
        description: 'Share one kitchen & meal ballot while keeping personal biometrics separate.',
      }),
      sharingDetails(),
      Option.isSome(model.accountUser) &&
        h.form
          .class('flex flex-col gap-3 border-t border-line pt-3')
          .on('submit', Messages.FondMessage.SubmittedJoinHousehold(), { preventDefault: true })
          .children(
            h.span.class('text-label font-medium text-fg').children('Join another household'),
            field(h, {
              htmlFor: 'fond-invite-code',
              label: 'Invite code',
              description: 'Enter a FOND-XXXXXX code shared by another household.',
              children: input(h, { disabled: model.joiningHousehold })
                .id('fond-invite-code')
                .attrs({
                  type: 'text',
                  autocomplete: 'off',
                  autocapitalize: 'characters',
                  spellcheck: 'false',
                  placeholder: 'FOND-XXXXXX',
                })
                .value(model.inviteCodeDraft)
                .on('input', ({ value }) => Messages.FondMessage.UpdatedInviteCodeDraft({ value })),
            }),
            model.joinHouseholdError !== null &&
              WebAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                title: 'Could not join household',
                description: model.joinHouseholdError,
              }),
            model.joinHouseholdSuccess !== null &&
              WebAlert.alert(h, {
                variant: 'default',
                tone: 'accent',
                size: 'sm',
                icon: CheckCircle2,
                title: 'Household updated',
                description: model.joinHouseholdSuccess,
              }),
            h.div.class('flex justify-end').children(
              button(h, {
                label: 'Join household',
                variant: 'primary',
                type: 'submit',
                size: 'sm',
                loading: model.joiningHousehold,
                loadingLabel: 'Joining',
                disabled: model.joiningHousehold || model.inviteCodeDraft.trim().length === 0,
              }),
            ),
          ),
    ),
  );
}

function addMemberForm(h: FondH, model: FondModelType) {
  const memberError = model.memberError ?? model.memberFormError;
  return h.form
    .class('flex flex-col gap-3 border-t border-line pt-3')
    .on('submit', Messages.FondMessage.SubmittedNewMember(), { preventDefault: true })
    .children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Add household member',
        description:
          'Each profile gets custom calorie/macro targets, ballot votes and training plan.',
      }),
      h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-3').children(
        field(h, {
          htmlFor: 'fond-member-name',
          label: 'Name',
          error: memberError ?? undefined,
          children: input(h)
            .id('fond-member-name')
            .attr('type', 'text')
            .attr('placeholder', 'e.g. Alex')
            .value(model.newMemberName)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberName({ value })),
        }),
        field(h, {
          htmlFor: 'fond-member-kcal',
          label: 'Daily calories',
          children: input(h)
            .id('fond-member-kcal')
            .attrs({ type: 'number', inputmode: 'numeric', min: '0' })
            .value(model.newMemberKcal)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberKcal({ value })),
        }),
        field(h, {
          htmlFor: 'fond-member-protein',
          label: 'Daily protein (g)',
          children: input(h)
            .id('fond-member-protein')
            .attrs({ type: 'number', inputmode: 'numeric', min: '0' })
            .value(model.newMemberProtein)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberProtein({ value })),
        }),
      ),
      h.div.class('flex flex-wrap items-center justify-end gap-2').children(
        button(h, {
          label: 'Cancel',
          variant: 'ghost',
          type: 'button',
          size: 'sm',
          onPress: Messages.FondMessage.ToggledAddMember({ open: false }),
        }),
        button(h, {
          label: 'Save member',
          variant: 'secondary',
          type: 'submit',
          size: 'sm',
        }),
      ),
    );
}

function householdProfilesCard(h: FondH, model: FondModelType, state: FondViewState) {
  const { activeProfile } = state;
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Household profiles',
        description: 'Select the active profile or customize nutrition & training targets.',
      }),
      h.div.class('flex flex-wrap items-center gap-2').children(
        Array.isReadonlyArrayNonEmpty(state.profiles)
          ? state.profiles.map((profile) =>
              button(h, {
                label: profile.name,
                variant: profile.id === state.activeProfileId ? 'secondary' : 'outline',
                size: 'sm',
                onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
              }).attr('aria-pressed', profile.id === state.activeProfileId ? 'true' : 'false'),
            )
          : badge(h, { label: 'Household', variant: 'outline' }),
        activeProfile !== null &&
          button(h, {
            label: 'Edit targets',
            variant: 'secondary',
            size: 'sm',
            icon: Pencil,
            onPress: Messages.FondMessage.OpenedProfileEditor({ profileId: activeProfile.id }),
          }),
        button(h, {
          label: 'Add member',
          variant: 'ghost',
          size: 'sm',
          icon: UserPlus,
          onPress: Messages.FondMessage.ToggledAddMember({ open: !model.addingMember }),
        }),
      ),
      activeProfile !== null &&
        h.span
          .class('text-caption text-fg-muted tabular-nums')
          .children(
            `${activeProfile.name} (${activeProfile.phase.toUpperCase()}) · Train ${activeProfile.trainingKcalTarget} · Rest ${activeProfile.restKcalTarget} kcal · ${activeProfile.proteinTarget}g P · ${activeProfile.stepsDaily.toLocaleString('en-US')} steps`,
          ),
      model.addingMember && addMemberForm(h, model),
    ),
  );
}

export function accountPanel(h: FondH, model: FondModelType, state: FondViewState) {
  return h.section
    .attr('aria-label', 'Account and household')
    .class('flex flex-col gap-4')
    .children(
      accountStatusCard(h, model),
      appleHealthCard(h, model),
      preferencesCard(h, model),
      householdProfilesCard(h, model, state),
      householdSharingCard(h, model),
      ProfileEditorDialog.profileEditorDialog(h, model, model.profileEditor, state.profiles.length),
    );
}
