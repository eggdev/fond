import * as Native from '@effect/ui-native/Native';
import * as Spaces from '@features/notes/model/spaces';
import { SpaceRow } from '@features/notes/native/space-row';
import * as Access from '@repo/access/contract/access';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Layers, Plus } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

const Message = Spaces.SpacesMessage;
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
      const { spaces } = h.queries;
      return Workspace.collection(h, {
        title: 'Spaces',
        count: AsyncResult.isSuccess(spaces) ? spaces.value.length + 1 : undefined,
        action:
          !model.naming &&
          button(h, {
            label: pending ? 'Creating…' : 'New space',
            icon: Plus,
            variant: 'primary',
            disabled: pending,
            onPress: Message.ClickedNewSpace(),
          }),
        children: h.scroll
          .prop('automaticallyAdjustKeyboardInsets', true)
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            model.naming &&
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: m.spacing,
                  padding: m.spacing * 4,
                })
                .children(
                  textField(h, {
                    label: 'Space name',
                    value: model.name,
                    maxLength: Access.maxSpaceNameLength,
                    onUpdate: (name) => Message.UpdatedName({ name }),
                  })
                    .prop('autoFocus', true)
                    .on('submit', Message.SubmittedSpace()),
                  button(h, {
                    label: 'Cancel',
                    variant: 'ghost',
                    size: 'sm',
                    onPress: Message.CancelledNaming(),
                  }),
                  button(h, {
                    label: 'Create',
                    variant: 'secondary',
                    size: 'sm',
                    disabled: pending || !model.name.trim(),
                    onPress: Message.SubmittedSpace(),
                  }),
                ),
            Workspace.row(h, {
              title: 'General',
              icon: Layers,
              meta: Typography.muted(h).children(
                h.props.spaceId === Access.generalSpaceId ? 'Current space' : 'All members',
              ),
              onOpen: Message.ClickedOpen({ spaceId: Access.generalSpaceId }),
            }),
            AsyncResult.isSuccess(spaces) &&
              spaces.value.map((id) =>
                SpaceRow(h, {
                  key: id,
                  props: { id, current: id === h.props.spaceId },
                  onEmit: () => Message.ClickedOpen({ spaceId: id }),
                }),
              ),
            AsyncResult.isFailure(spaces) &&
              Typography.muted(h).children('Other spaces couldn’t load. Check your connection.'),
          ),
      });
    },
  })
  .pipe(Component.provide(Spaces.spacesLayers));
