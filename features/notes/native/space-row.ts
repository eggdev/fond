import * as Native from '@effect/ui-native/Native';
import * as ModelSpaceRow from '@features/notes/model/space-row';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Array } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Layers } from 'lucide';

export const SpaceRow = Native.component({
  ...ModelSpaceRow.spaceRowDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...ModelSpaceRow.spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;

      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.view;
      }

      const { name } = result.value;
      const member =
        AsyncResult.isSuccess(h.queries.membership) &&
        Array.isReadonlyArrayNonEmpty(h.queries.membership.value);
      const pending =
        h.isRunning(ModelSpaceRow.ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      const leaveLabel = pending ? 'Leaving…' : 'Leave';
      const joinLabel = pending ? 'Joining…' : 'Join';

      const membership = member ? 'Joined' : 'Available to join';
      return Workspace.row(h, {
        title: name,
        icon: Layers,
        meta: Typography.muted(h).children(h.props.current ? 'Current space' : membership),
        onOpen: ModelSpaceRow.SpaceRowMessage.ClickedOpen(),
        actions: member
          ? button(h, {
              label: leaveLabel,
              variant: 'ghost',
              size: 'sm',
              loading: pending,
              accessibleName: `${leaveLabel} ${name}`,
              onPress: ModelSpaceRow.SpaceRowMessage.ClickedLeave(),
            }).style({ alignSelf: 'center' })
          : button(h, {
              label: joinLabel,
              variant: 'secondary',
              size: 'sm',
              loading: pending,
              accessibleName: `${joinLabel} ${name}`,
              onPress: ModelSpaceRow.SpaceRowMessage.ClickedJoin(),
            }).style({ alignSelf: 'center' }),
      });
    },
  })
  .pipe(Component.provide(ModelSpaceRow.spaceRowLayers));
