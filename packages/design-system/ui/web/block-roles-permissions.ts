import type { BlockRolesPermissionsOptions } from '@repo/design-system/ui/block-roles-permissions-options';
import * as BlockRolesPermissionsState from '@repo/design-system/ui/block-roles-permissions-state';
import type { PermissionRole } from '@repo/design-system/ui/block-roles-permissions-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockRolesPermissionsWeb as web } from '@repo/design-system/ui/web/internal/block-roles-permissions.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Effect, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, CircleCheck, Lock, Minus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const GRID_NAV = new Set(['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
const stepGridCell = (
  r: number,
  c: number,
  last: number,
  width: number,
  key: string,
  ctrl: boolean,
) => {
  if (key === 'ArrowRight') {
    return [r, Math.min(width, c + 1)] as const;
  }
  if (key === 'ArrowLeft') {
    return [r, Math.max(0, c - 1)] as const;
  }
  if (key === 'ArrowDown') {
    return [Math.min(last, r + 1), c] as const;
  }
  if (key === 'ArrowUp') {
    return [Math.max(0, r - 1), c] as const;
  }
  if (key === 'Home') {
    return [ctrl ? 0 : r, 0] as const;
  }
  return [ctrl ? last : r, width] as const;
};

const GridKeys = Mount.make('BlockRolesGridKeys', { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      yield* Stream.runDrain(changes);
      return Component.noop;
    }
    const rows = () =>
      [...node.querySelectorAll<HTMLElement>('tbody tr')].map((tr) => [
        ...tr.querySelectorAll<HTMLElement>('[data-cell]'),
      ]);
    const onKey = (event: KeyboardEvent) => {
      const { target } = event;
      if (
        !(target instanceof HTMLElement) ||
        !Object.hasOwn(target.dataset, 'cell') ||
        !GRID_NAV.has(event.key)
      ) {
        return;
      }
      const grid = rows();
      const r = grid.findIndex((row) => row.includes(target));
      const rowCells = grid[r];
      if (r === -1 || rowCells === undefined) {
        return;
      }
      const [nr, nc] = stepGridCell(
        r,
        rowCells.indexOf(target),
        grid.length - 1,
        rowCells.length - 1,
        event.key,
        event.ctrlKey,
      );
      event.preventDefault();
      const next = grid[nr]?.[nc];
      if (next === undefined || next === target) {
        return;
      }
      target.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    };
    node.addEventListener('keydown', onKey);
    yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener('keydown', onKey)));
    yield* Stream.runDrain(changes);
    return Component.noop;
  }).pipe(Effect.scoped),
);

const groupGrantState = (granted: number, total: number): 'on' | 'mixed' | 'off' => {
  if (granted === total) {
    return 'on';
  }
  return granted === 0 ? 'off' : 'mixed';
};

const sameGrants = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((x) => b.includes(x));

const boxStyle = (state: 'on' | 'mixed' | 'off', locked: boolean) => {
  if (state === 'off') {
    return web.boxOff;
  }
  return locked ? web.boxLocked : web.boxOn;
};

const checkedAttr = (state: 'on' | 'mixed' | 'off') => {
  if (state === 'on') {
    return 'true';
  }
  return state === 'mixed' ? 'mixed' : 'false';
};

const Control = Html.component(BlockRolesPermissionsState.blockRolesPermissionsSpec).make({
  ...BlockRolesPermissionsState.blockRolesPermissionsState,
  view: (h, model) => {
    const changedRoles = model.roles.filter(
      (r) =>
        !(r.id in model.saved) || !sameGrants(model.grants[r.id] ?? [], model.saved[r.id] ?? []),
    ).length;
    const unsaved = changedRoles > 0;

    const box = (state: 'on' | 'mixed' | 'off', locked: boolean) => {
      let icon:
        | View.Content<typeof BlockRolesPermissionsState.BlockRolesPermissionsMessage.Type>
        | '' = '';
      if (state === 'on') {
        icon = uiIcon(h, { icon: Check, size: 12 });
      } else if (state === 'mixed') {
        icon = uiIcon(h, { icon: Minus, size: 12 });
      }
      return h.span
        .attr('aria-hidden', 'true')
        .class(css(web.box, boxStyle(state, locked)))
        .children(icon);
    };

    const cell = (
      key: string,
      label: string,
      state: 'on' | 'mixed' | 'off',
      options: { readonly locked: boolean; readonly changed: boolean; readonly first: boolean },
      onClick: typeof BlockRolesPermissionsState.BlockRolesPermissionsMessage.Type,
    ) => {
      const btn = h.button
        .attr('type', 'button')
        .attr('role', 'checkbox')
        .attr('data-cell', key)
        .attr('aria-checked', checkedAttr(state))
        .attr('aria-disabled', options.locked ? 'true' : undefined)
        .attr('aria-label', label)
        .attr('tabindex', options.first ? '0' : '-1')
        .class(css(web.cellBtn, options.locked && web.cellLocked));
      const clickable = options.locked ? btn : btn.on('click', onClick);
      return h.td
        .key(key)
        .attr('role', 'gridcell')
        .class(css(web.tdCell))
        .children(
          clickable.children(
            box(state, options.locked),
            options.changed ? h.span.attr('aria-hidden', 'true').class(css(web.dotChanged)) : '',
          ),
        );
    };

    const roleHead = (r: PermissionRole) =>
      h.th
        .key(r.id)
        .attr('scope', 'col')
        .class(css(web.roleTh))
        .children(
          h.div.class(css(web.roleHeadCol)).children(
            r.id === BlockRolesPermissionsState.OWNER_ROLE_ID
              ? h.span
                  .class(css(web.ownerBadge))
                  .children(uiIcon(h, { icon: Lock, size: 12 }), r.name)
              : dropdownMenu(h, {
                  key: `menu-${r.id}`,
                  align: 'center',
                  trigger: h.button
                    .attr('type', 'button')
                    .attr('aria-label', `${r.name} role options`)
                    .class(css(web.roleTrigger))
                    .children(
                      h.span.class(css(blockChromeWeb.truncate)).children(r.name),
                      uiIcon(h, { icon: ChevronDown, size: 14 }),
                    ),
                  nodes: [
                    MenuNodes.menuItem(
                      {
                        value: 'duplicate',
                        onSelect: () =>
                          BlockRolesPermissionsState.BlockRolesPermissionsMessage.Duplicated({
                            role: r.id,
                          }),
                      },
                      'Duplicate role',
                    ),
                    MenuNodes.menuItem(
                      {
                        value: 'clear',
                        onSelect: () =>
                          BlockRolesPermissionsState.BlockRolesPermissionsMessage.Cleared({
                            role: r.id,
                          }),
                      },
                      'Clear all permissions',
                    ),
                  ],
                }),
            h.span
              .class(css(web.peopleCount))
              .children(BlockRolesPermissionsState.peopleLabel(r.people)),
          ),
        );

    let firstCell = true;
    const nextFirst = () => {
      const was = firstCell;
      firstCell = false;
      return was;
    };

    const groupRows = BlockRolesPermissionsState.PERMISSION_GROUPS.flatMap((g) => {
      const open = !model.folded.includes(g.id);
      const groupRow = h.tr
        .key(`group-${g.id}`)
        .class(css(web.trRule))
        .children(
          h.th
            .attr('scope', 'row')
            .class(css(web.groupTh))
            .children(
              h.button
                .attr('type', 'button')
                .attr('aria-expanded', open ? 'true' : 'false')
                .attr('aria-label', `${g.name}, ${g.perms.length} permissions`)
                .class(css(web.groupBtn))
                .on(
                  'click',
                  BlockRolesPermissionsState.BlockRolesPermissionsMessage.Folded({ group: g.id }),
                )
                .children(
                  uiIcon(h, {
                    icon: ChevronDown,
                    size: 14,
                    className: css(web.chevron, !open && web.chevronFolded),
                  }),
                  h.span.class(css(web.groupName)).children(g.name),
                  h.span.class(css(web.groupCount)).children(String(g.perms.length)),
                ),
            ),
          ...model.roles.map((r) => {
            const granted = g.perms.filter((p) => (model.grants[r.id] ?? []).includes(p.id)).length;
            const state = groupGrantState(granted, g.perms.length);
            return cell(
              `${g.id}|${r.id}`,
              `${g.name}, all ${g.perms.length} permissions, ${r.name}`,
              state,
              {
                locked: r.id === BlockRolesPermissionsState.OWNER_ROLE_ID,
                changed: false,
                first: nextFirst(),
              },
              BlockRolesPermissionsState.BlockRolesPermissionsMessage.ToggledGroup({
                role: r.id,
                group: g.id,
              }),
            );
          }),
        );
      const permRows = open
        ? g.perms.map((p) =>
            h.tr
              .key(`perm-${p.id}`)
              .class(css(web.trRule))
              .children(
                h.th.attr('scope', 'row').class(css(web.permTh)).children(p.label),
                ...model.roles.map((r) => {
                  const on = (model.grants[r.id] ?? []).includes(p.id);
                  const was =
                    r.id in model.saved ? (model.saved[r.id] ?? []).includes(p.id) : false;
                  return cell(
                    `${p.id}|${r.id}`,
                    `${p.label}, ${r.name}`,
                    on ? 'on' : 'off',
                    {
                      locked: r.id === BlockRolesPermissionsState.OWNER_ROLE_ID,
                      changed: on !== was,
                      first: false,
                    },
                    BlockRolesPermissionsState.BlockRolesPermissionsMessage.Toggled({
                      role: r.id,
                      perm: p.id,
                    }),
                  );
                }),
              ),
          )
        : [];
      return [groupRow, ...permRows];
    });

    const table = h.table
      .attr('role', 'grid')
      .attr('aria-labelledby', 'roles-permissions-title')
      .class(css(web.table))
      .onMount(GridKeys({}))
      .children(
        h.thead.children(
          h.tr.class(css(web.trRule)).children(
            h.th
              .attr('scope', 'col')
              .class(css(web.permColHead))
              .children(h.span.class(css(web.permColLabel)).children('Permission')),
            ...model.roles.map(roleHead),
          ),
        ),
        h.tbody.children(groupRows),
      );

    const avatars = h.div
      .attr('aria-hidden', 'true')
      .class(css(web.avatars))
      .children(
        ...BlockRolesPermissionsState.ROLE_AVATARS.map((a, i) =>
          h.span
            .key(a.id)
            .class(css(web.avatarItem, i > 0 && web.avatarOverlap))
            .children(
              h.span
                .class(css(web.avatarCircle))
                .style({ borderColor: a.color })
                .children(a.initials),
            ),
        ),
        h.span.class(css(web.avatarExtra)).children('+8'),
      );

    let totalPeople = 0;
    for (const r of model.roles) {
      totalPeople += r.people;
    }

    return h.section
      .attr('aria-labelledby', 'roles-permissions-title')
      .class(css(blockChrome.card, web.cardContainer), h.props.className)
      .children(
        h.header
          .class(css(web.headerRow))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2
                  .attr('id', 'roles-permissions-title')
                  .class(css(blockChrome.title))
                  .children('Roles and permissions'),
                h.p
                  .class(css(blockChrome.subtitle))
                  .children(
                    `Harbour Street, ${totalPeople} members across ${model.roles.length} roles`,
                  ),
              ),
            avatars,
          ),
        h.div.class(css(web.tableWrap)).children(table),
        unsaved
          ? h.div
              .key('bar')
              .attr('role', 'group')
              .attr('aria-label', 'Unsaved changes')
              .class(css(web.stickyBar))
              .children(
                h.p
                  .class(css(web.barText))
                  .children(
                    h.span
                      .class(css(web.barCount))
                      .children(rollingNumber(h, { key: 'changes', text: String(changedRoles) })),
                    changedRoles === 1 ? ' unsaved change' : ' unsaved changes',
                  ),
                h.div.class(css(web.barActions)).children(
                  button(h, {
                    variant: 'outline',
                    className: css(web.bold),
                    onPress: BlockRolesPermissionsState.BlockRolesPermissionsMessage.Discarded(),
                  }).children('Discard'),
                  button(h, {
                    className: css(web.bold),
                    onPress: BlockRolesPermissionsState.BlockRolesPermissionsMessage.Saved(),
                  }).children('Save changes'),
                ),
              )
          : '',
        h.p
          .attr('aria-live', 'polite')
          .class(css(model.notice !== '' && !unsaved ? web.noticeBar : blockChromeWeb.srOnly))
          .children(
            model.notice !== '' && !unsaved && model.notice === 'Permissions saved.'
              ? uiIcon(h, { icon: CircleCheck, size: 16, color: 'var(--success-fg)' })
              : '',
            model.notice,
          ),
      );
  },
});

export function blockRolesPermissions<M>(h: Html.H<M>, options: BlockRolesPermissionsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
