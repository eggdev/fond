import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockRolesPermissionsOptions } from '@repo/design-system/ui/block-roles-permissions-options';
import * as BlockRolesPermissionsState from '@repo/design-system/ui/block-roles-permissions-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockRolesPermissionsParts from '@repo/design-system/ui/native/internal/block-roles-permissions-parts';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronRight, CircleCheck } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const sameGrants = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((x) => b.includes(x));

const groupGrantState = (granted: number, total: number): 'on' | 'mixed' | 'off' => {
  if (granted === total) {
    return 'on';
  }
  return granted === 0 ? 'off' : 'mixed';
};

const Control = Native.component({
  ...BlockRolesPermissionsState.blockRolesPermissionsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockRolesPermissionsState.blockRolesPermissionsState,
  view: (h, model) => {
    const t = h.reads.theme;
    const chrome = blockChrome(t);
    const changedRoles = model.roles.filter(
      (r) =>
        !(r.id in model.saved) || !sameGrants(model.grants[r.id] ?? [], model.saved[r.id] ?? []),
    ).length;
    const unsaved = changedRoles > 0;
    let totalPeople = 0;
    for (const r of model.roles) {
      totalPeople += r.people;
    }

    return h.view.style(chrome.card.view).children(
      h.view.style(chrome.header.view).children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.style(chrome.title.text).children('Roles and permissions'),
            h.text
              .style(chrome.subtitle.text)
              .children(
                `Harbour Street, ${totalPeople} members across ${model.roles.length} roles`,
              ),
          ),
        h.view
          .prop('accessible', false)
          .style({ flexDirection: 'row', alignItems: 'center' })
          .children(
            ...BlockRolesPermissionsState.ROLE_AVATARS.map((a, i) =>
              h.view
                .key(a.id)
                .style({
                  width: 26,
                  height: 26,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  borderWidth: 2,
                  borderStyle: 'solid',
                  borderColor: a.color,
                  backgroundColor: t.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginLeft: i > 0 ? -8 : 0,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 10,
                      fontWeight: '600',
                      color: t.fg,
                    })
                    .children(a.initials),
                ),
            ),
            h.text
              .style({
                marginLeft: 4,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children('+8'),
          ),
      ),
      h.view.children(
        h.view.children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'flex-start',
              paddingHorizontal: sp * 3,
              paddingVertical: sp * 3,
              borderBottomWidth: 1,
              borderBottomColor: t.line,
            })
            .children(
              h.view.style({ width: 170, justifyContent: 'center' }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textCaption,
                    color: t.fgMuted,
                  })
                  .children('Permission'),
              ),
              ...model.roles.map((r) => BlockRolesPermissionsParts.renderNativeRoleHead(h, r)),
            ),
          ...BlockRolesPermissionsState.PERMISSION_GROUPS.flatMap((g) => {
            const open = !model.folded.includes(g.id);
            const groupRow = h.view
              .key(`group-${g.id}`)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: sp * 3,
                minHeight: 41,
                borderBottomWidth: 1,
                borderBottomColor: t.line,
              })
              .children(
                Pressable(h, {
                  onPress: BlockRolesPermissionsState.BlockRolesPermissionsMessage.Folded({
                    group: g.id,
                  }),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `${g.name}, ${g.perms.length} permissions`)
                  .prop('accessibilityState', { expanded: open })
                  .style({
                    width: 170,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: sp * 2,
                    minHeight: 41,
                  })
                  .children(
                    icon(h, {
                      icon: open ? ChevronDown : ChevronRight,
                      size: 14,
                      color: t.fgMuted,
                    }),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        fontWeight: '600',
                        color: t.fg,
                      })
                      .children(g.name),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        color: t.fgMuted,
                      })
                      .children(String(g.perms.length)),
                  ),
                ...model.roles.map((r) => {
                  const granted = g.perms.filter((p) =>
                    (model.grants[r.id] ?? []).includes(p.id),
                  ).length;
                  const state = groupGrantState(granted, g.perms.length);
                  return h.view
                    .key(`${g.id}|${r.id}`)
                    .style({ width: 72, alignItems: 'center' })
                    .children(
                      BlockRolesPermissionsParts.renderNativeGridCell(
                        h,
                        `${g.id}|${r.id}`,
                        `${g.name}, all ${g.perms.length} permissions, ${r.name}`,
                        state,
                        r.id === BlockRolesPermissionsState.OWNER_ROLE_ID,
                        false,
                        BlockRolesPermissionsState.BlockRolesPermissionsMessage.ToggledGroup({
                          role: r.id,
                          group: g.id,
                        }),
                      ),
                    );
                }),
              );

            const permRows = open
              ? g.perms.map((p) =>
                  h.view
                    .key(`perm-${p.id}`)
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: sp * 3,
                      minHeight: 41,
                      borderBottomWidth: 1,
                      borderBottomColor: t.line,
                    })
                    .children(
                      h.view.style({ width: 170, paddingLeft: sp * 6 }).children(
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: sp * 3.5,
                            color: t.fg,
                          })
                          .children(p.label),
                      ),
                      ...model.roles.map((r) => {
                        const on = (model.grants[r.id] ?? []).includes(p.id);
                        const was =
                          r.id in model.saved ? (model.saved[r.id] ?? []).includes(p.id) : false;
                        return h.view
                          .key(`${p.id}|${r.id}`)
                          .style({ width: 72, alignItems: 'center' })
                          .children(
                            BlockRolesPermissionsParts.renderNativeGridCell(
                              h,
                              `${p.id}|${r.id}`,
                              `${p.label}, ${r.name}`,
                              on ? 'on' : 'off',
                              r.id === BlockRolesPermissionsState.OWNER_ROLE_ID,
                              on !== was,
                              BlockRolesPermissionsState.BlockRolesPermissionsMessage.Toggled({
                                role: r.id,
                                perm: p.id,
                              }),
                            ),
                          );
                      }),
                    ),
                )
              : [];

            return [groupRow, ...permRows];
          }),
        ),
      ),
      unsaved &&
        h.view
          .key('bar')
          .style({
            ...chrome.divider.view,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            gap: sp * 3,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
              rollingNumber(h, { key: 'changes', text: String(changedRoles) }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  color: t.fg,
                })
                .children(changedRoles === 1 ? 'unsaved change' : 'unsaved changes'),
            ),
            h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
              button(h, {
                variant: 'outline',
                label: 'Discard',
                onPress: BlockRolesPermissionsState.BlockRolesPermissionsMessage.Discarded(),
              }),
              button(h, {
                label: 'Save changes',
                onPress: BlockRolesPermissionsState.BlockRolesPermissionsMessage.Saved(),
              }),
            ),
          ),
      model.notice !== '' &&
        !unsaved &&
        h.view
          .prop('accessibilityLiveRegion', 'polite')
          .style({
            ...chrome.divider.view,
            flexDirection: 'row',
            alignItems: 'center',
            gap: sp * 2,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
          })
          .children(
            model.notice === 'Permissions saved.' &&
              icon(h, { icon: CircleCheck, size: 16, color: t.successFg }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fg,
              })
              .children(model.notice),
          ),
    );
  },
});

export function blockRolesPermissions<M>(
  h: ThemedH<M>,
  options: BlockRolesPermissionsOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
