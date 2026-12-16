import * as Gate from '@features/notes/gate';
import * as Spaces from '@features/notes/model/spaces';
import { SpaceRow } from '@features/notes/web/space-row';
import * as Access from '@repo/access/contract/access';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { textField } from '@repo/design-system/ui/web/text-field';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

export const SpacesPanel = Html.component(Spaces.spacesDefinition)
  .make({
    ...Spaces.spacesLogic,
    view: (h, model) => {
      const pending =
        h.isRunning(Spaces.CreateSpace) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return h.nav
        .attr('aria-label', 'Spaces')
        .class('flex flex-col gap-3')
        .children(
          h.div.class('flex items-center justify-between gap-2').children(
            WebSidebar.sidebarGroupLabel(h).children('Spaces'),
            !model.naming &&
              button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: Spaces.SpacesMessage.ClickedNewSpace(),
              }),
          ),
          WebSidebar.sidebarGroup(h)
            .attr('role', 'list')
            .children(
              h.div
                .attr('role', 'listitem')
                .class('flex pointer-coarse:min-h-11')
                .children(
                  WebSidebar.sidebarItem(h, {
                    label: 'General',
                    active: h.props.spaceId === Access.generalSpaceId,
                    className: 'flex-1',
                    href: Gate.notesHref(Access.generalSpaceId),
                    onPress: Spaces.SpacesMessage.ClickedOpen({
                      spaceId: Access.generalSpaceId,
                    }),
                  }),
                ),
              AsyncResult.isSuccess(h.queries.spaces) &&
                h.queries.spaces.value.map((id) =>
                  SpaceRow(h, {
                    key: id,
                    props: { id, current: id === h.props.spaceId },
                  }),
                ),
            ),
          model.naming &&
            WebCard.card(h, { size: 'sm' }).children(
              h.div.class('flex flex-col gap-3').children(
                textField(h, {
                  label: 'Space name',
                  value: model.name,
                  maxLength: Access.maxSpaceNameLength,
                  onUpdate: (name) => Spaces.SpacesMessage.UpdatedName({ name }),
                })
                  .attr('autofocus', '')
                  .on('keydown', ({ key, composing }) => {
                    if (key === 'Escape') {
                      return Spaces.SpacesMessage.CancelledNaming();
                    }
                    return key === 'Enter' && !composing
                      ? Spaces.SpacesMessage.SubmittedSpace()
                      : undefined;
                  }),
                h.div.class('flex justify-end gap-2').children(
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
