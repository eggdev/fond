import * as Gate from '@features/notes/gate';
import * as Spaces from '@features/notes/model/spaces';
import * as SpaceRow from '@features/notes/web/space-row';
import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import { button } from '@repo/design-system/ui/web/button';
import { field } from '@repo/design-system/ui/web/field';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { textField } from '@repo/design-system/ui/web/text-field';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Folder, LayoutGrid, Plus } from 'lucide';

const SpacesDef = Html.component(Spaces.spacesDefinition);

const spaceLinks = SpacesDef.fragment((h, compact: boolean) =>
  WebSidebar.sidebarGroup(h)
    .attr('role', 'list')
    .children(
      h.div
        .attr('role', 'listitem')
        .class('flex pointer-coarse:min-h-11')
        .children(
          WebSidebar.sidebarItem(h, {
            label: 'General',
            icon: Folder,
            active: h.props.spaceId === Access.generalSpaceId,
            className: 'min-w-0 flex-1',
            href: Gate.notesHref(Access.generalSpaceId),
            onPress: Spaces.SpacesMessage.ClickedOpen({ spaceId: Access.generalSpaceId }),
          }),
        ),
      AsyncResult.isSuccess(h.queries.spaces) &&
        h.queries.spaces.value.map((id) => {
          const Row = compact ? SpaceRow.RailLink : SpaceRow.SpaceRow;
          return Row(h, {
            key: id,
            props: { id, current: id === h.props.spaceId },
            onEmit: () => Spaces.SpacesMessage.ClickedOpen({ spaceId: id }),
          });
        }),
    ),
);

export const SpaceRail = SpacesDef.make({
  ...Spaces.spacesLogic,
  view: (h) =>
    h.nav
      .attr('aria-label', 'Spaces')
      .class('flex flex-col gap-2')
      .children(
        h.span.class('px-2.5 text-caption font-medium text-fg-muted').children('Spaces'),
        spaceLinks(h, true),
      ),
}).pipe(Component.provide(Spaces.spacesLayers));

const newSpace = SpacesDef.fragment((h, name: string) =>
  h.div.class('flex max-w-md flex-col gap-3 py-4').children(
    field(h, {
      label: 'Space name',
      children: textField(h, {
        label: 'Space name',
        value: name,
        maxLength: Access.maxSpaceNameLength,
        onUpdate: (value) => Spaces.SpacesMessage.UpdatedName({ name: value }),
      })
        .attr('autofocus', '')
        .on('keydown', ({ key, composing }) => {
          if (key === 'Escape') {
            return Spaces.SpacesMessage.CancelledNaming();
          }
          return !composing && key === 'Enter' ? Spaces.SpacesMessage.SubmittedSpace() : undefined;
        }),
    }),
    h.div.class('flex justify-end gap-2').children(
      button(h, {
        label: 'Cancel',
        variant: 'ghost',
        onPress: Spaces.SpacesMessage.CancelledNaming(),
      }),
      button(h, {
        label: 'Create',
        variant: 'primary',
        disabled: !name.trim(),
        onPress: Spaces.SpacesMessage.SubmittedSpace(),
      }),
    ),
  ),
);

export const SpacesPanel = SpacesDef.make({
  ...Spaces.spacesLogic,
  view: (h, model) => {
    const pending =
      h.isRunning(Spaces.CreateSpace) ||
      (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);

    return Workspace.collection(h, {
      title: 'Spaces',
      action:
        !model.naming &&
        button(h, {
          label: pending ? 'Creating…' : 'New space',
          icon: Plus,
          variant: 'secondary',
          size: 'sm',
          className: 'ml-auto',
          disabled: pending,
          onPress: Spaces.SpacesMessage.ClickedNewSpace(),
        }),
      children: h.div.class('flex flex-col gap-4').children(
        model.naming && newSpace(h, model.name),
        h.nav.attr('aria-label', 'Spaces').class('workspace-spaces').children(spaceLinks(h, false)),
        button(h, {
          label: 'Gallery',
          icon: LayoutGrid,
          variant: 'ghost',
          size: 'sm',
          className: 'self-start desktop:hidden',
          element: h.a.attr('href', AppRoute.Gallery.href()),
        }),
      ),
    });
  },
}).pipe(Component.provide(Spaces.spacesLayers));
