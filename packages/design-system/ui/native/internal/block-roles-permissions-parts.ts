import { Pressable } from '@effect/ui-native/kit';
import * as BlockRolesPermissionsState from '@repo/design-system/ui/block-roles-permissions-state';
import type { PermissionRole } from '@repo/design-system/ui/block-roles-permissions-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Lock, Minus } from 'lucide';

type M = typeof BlockRolesPermissionsState.BlockRolesPermissionsMessage.Type;

const cellIcon = (h: ThemedH<M>, state: 'on' | 'mixed' | 'off', locked: boolean) => {
  const t = h.reads.theme;
  const color = locked ? t.fg : t.onAccent;
  if (state === 'on') {
    return icon(h, { icon: Check, size: 12, color });
  }
  if (state === 'mixed') {
    return icon(h, { icon: Minus, size: 12, color });
  }
  return null;
};

const cellBorderColor = (
  state: 'on' | 'mixed' | 'off',
  locked: boolean,
  line: string,
  muted: string,
  accent: string,
) => {
  if (state === 'off') {
    return muted;
  }
  return locked ? line : accent;
};

const cellCheckedState = (state: 'on' | 'mixed' | 'off'): boolean | 'mixed' => {
  if (state === 'on') {
    return true;
  }
  return state === 'mixed' ? 'mixed' : false;
};

export function renderNativeGridCell(
  h: ThemedH<M>,
  key: string,
  label: string,
  state: 'on' | 'mixed' | 'off',
  locked: boolean,
  changed: boolean,
  onPress: M,
) {
  const t = h.reads.theme;
  const borderColor = cellBorderColor(state, locked, t.line, t.fgMuted, t.accent);
  const checked = cellCheckedState(state);

  return Pressable(h, {
    ...(locked ? {} : { onPress }),
    props: { pressedStyle: { opacity: 0.7 } },
  })
    .key(key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'checkbox')
    .prop('accessibilityLabel', label)
    .prop('accessibilityState', { checked, disabled: locked })
    .style({
      width: 48,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    })
    .children(
      h.view
        .style({
          width: 16,
          height: 16,
          borderRadius: 4,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor,
          backgroundColor: state !== 'off' && !locked ? t.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(cellIcon(h, state, locked)),
      changed &&
        h.view.style({
          position: 'absolute',
          right: 8,
          top: 4,
          width: 6,
          height: 6,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: '#fb923c',
        }),
    );
}

export function renderNativeRoleHead(h: ThemedH<M>, r: PermissionRole) {
  const t = h.reads.theme;
  return h.view
    .key(r.id)
    .style({ width: 72, alignItems: 'center', gap: 4 })
    .children(
      r.id === BlockRolesPermissionsState.OWNER_ROLE_ID
        ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
            icon(h, { icon: Lock, size: 12, color: t.fgMuted }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                fontWeight: '600',
                color: t.fg,
              })
              .children(r.name),
          )
        : dropdownMenu(h, {
            key: `menu-${r.id}`,
            trigger: { label: r.name, variant: 'ghost' },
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
                    BlockRolesPermissionsState.BlockRolesPermissionsMessage.Cleared({ role: r.id }),
                },
                'Clear all permissions',
              ),
            ],
          }),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 11,
          color: t.fgMuted,
        })
        .children(BlockRolesPermissionsState.peopleLabel(r.people)),
    );
}
