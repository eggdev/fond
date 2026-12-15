import * as Native from '@effect/ui-native/Native';
import * as ModelSpaceRow from '@features/notes/model/space-row';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeSidebar from '@repo/design-system/ui/native/sidebar';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Array } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

// Keep a 44pt minimum row height so the sidebar item fills the native touch target.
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

      return h.view
        .style({
          flexDirection: 'row',
          minHeight: NativeTokens.nativeMetrics.controlHeight,
          gap: NativeTokens.nativeMetrics.spacing,
        })
        .children(
          NativeSidebar.sidebarItem(h, {
            label: name,
            active: h.props.current,
            onPress: ModelSpaceRow.SpaceRowMessage.ClickedOpen(),
          }).style({ flex: 1, minWidth: 0 }),
          member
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
        );
    },
  })
  .pipe(Component.provide(ModelSpaceRow.spaceRowLayers));
