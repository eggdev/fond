import * as Native from '@effect/ui-native/Native';
import * as Spaces from '@features/notes/model/spaces';
import { SpaceRow } from '@features/notes/native/space-row';
import * as Access from '@repo/access/contract/access';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import * as NativeList from '@repo/design-system/ui/native/list';
import * as NativeSidebar from '@repo/design-system/ui/native/sidebar';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

export const SpacesPanel = Native.component({
  ...Spaces.spacesDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Spaces.spacesLogic,
    view: (h, model) => {
      const pending =
        h.isRunning(Spaces.CreateSpace) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return h.view
        .prop('accessibilityLabel', 'Spaces')
        .style({ gap: NativeTokens.nativeMetrics.spacing * 3 })
        .children(
          NativeList.listHeader(h).children(
            heading(h, 2).children('Spaces'),
            !model.naming &&
              button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: Spaces.SpacesMessage.ClickedNewSpace(),
              }),
          ),
          NativeSidebar.sidebarGroup(h).children(
            h.view
              .style({ flexDirection: 'row', minHeight: NativeTokens.nativeMetrics.controlHeight })
              .children(
                NativeSidebar.sidebarItem(h, {
                  label: 'General',
                  active: h.props.spaceId === Access.generalSpaceId,
                  onPress: Spaces.SpacesMessage.ClickedOpen({ spaceId: Access.generalSpaceId }),
                }).style({ flex: 1 }),
              ),
            AsyncResult.isSuccess(h.queries.spaces) &&
              h.queries.spaces.value.map((id) =>
                SpaceRow(h, { key: id, props: { id, current: id === h.props.spaceId } }),
              ),
          ),
          model.naming &&
            NativeList.list(h).children(
              NativeList.listItem(h).children(
                h.view
                  .style({
                    flex: 1,
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: NativeTokens.nativeMetrics.spacing * 2,
                    paddingVertical: NativeTokens.nativeMetrics.spacing * 2,
                  })
                  .children(
                    textField(h, {
                      label: 'Space name',
                      value: model.name,
                      maxLength: Access.maxSpaceNameLength,
                      onUpdate: (name) => Spaces.SpacesMessage.UpdatedName({ name }),
                    })
                      .prop('autoFocus', true)
                      .on('submit', Spaces.SpacesMessage.SubmittedSpace()),
                    button(h, {
                      label: 'Cancel',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: Spaces.SpacesMessage.CancelledNaming(),
                    }),
                    button(h, {
                      label: 'Create',
                      variant: 'secondary',
                      size: 'sm',
                      disabled: pending,
                      onPress: Spaces.SpacesMessage.SubmittedSpace(),
                    }),
                  ),
              ),
            ),
        );
    },
  })
  .pipe(Component.provide(Spaces.spacesLayers));
