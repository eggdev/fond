import * as Gate from '@features/notes/gate';
import * as ModelSpaceRow from '@features/notes/model/space-row';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { Array } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Folder } from 'lucide';

export const RailLink = Html.component(ModelSpaceRow.spaceRowDefinition)
  .make({
    ...ModelSpaceRow.spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      if (
        !AsyncResult.isSuccess(result) ||
        !result.value ||
        !AsyncResult.isSuccess(h.queries.membership) ||
        !Array.isReadonlyArrayNonEmpty(h.queries.membership.value)
      ) {
        return h.text('');
      }

      return h.div.attr('role', 'listitem').children(
        WebSidebar.sidebarItem(h, {
          label: result.value.name,
          active: h.props.current,
          icon: Folder,
          href: Gate.notesHref(h.props.id),
          onPress: ModelSpaceRow.SpaceRowMessage.ClickedOpen(),
        }),
      );
    },
  })
  .pipe(Component.provide(ModelSpaceRow.spaceRowLayers));

// Keep at least 44px height on touch screens so the sidebar item stretches to fill the hit target.
export const SpaceRow = Html.component(ModelSpaceRow.spaceRowDefinition)
  .make({
    ...ModelSpaceRow.spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;

      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.text('');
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

      return h.div
        .attr('role', 'listitem')
        .class('flex gap-1 pointer-coarse:min-h-11')
        .children(
          member
            ? WebSidebar.sidebarItem(h, {
                label: name,
                icon: Folder,
                active: h.props.current,
                className: 'min-w-0 flex-1',
                href: Gate.notesHref(h.props.id),
                onPress: ModelSpaceRow.SpaceRowMessage.ClickedOpen(),
              })
            : h.span
                .class('flex min-w-0 flex-1 items-center gap-3 px-2.5 text-fg-muted')
                .children(
                  icon(h, { icon: Folder, size: 16 }),
                  h.span.class('truncate').children(name),
                ),
          member
            ? button(h, {
                label: leaveLabel,
                variant: 'ghost',
                size: 'sm',
                loading: pending,
                accessibleName: `${leaveLabel} ${name}`,
                className: 'self-center',
                onPress: ModelSpaceRow.SpaceRowMessage.ClickedLeave(),
              })
            : button(h, {
                label: joinLabel,
                variant: 'secondary',
                size: 'sm',
                loading: pending,
                accessibleName: `${joinLabel} ${name}`,
                className: 'self-center',
                onPress: ModelSpaceRow.SpaceRowMessage.ClickedJoin(),
              }),
        );
    },
  })
  .pipe(Component.provide(ModelSpaceRow.spaceRowLayers));
