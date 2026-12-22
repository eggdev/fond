import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check, Minus, Plus } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

export function page<M>(h: ThemedH<M>) {
  const wide = h.reads.theme.isWide === true;
  return h.view.style({
    width: '100%',
    maxWidth: m.spacing * 300,
    alignSelf: 'center',
    paddingHorizontal: m.spacing * (wide ? 7 : 4),
    paddingTop: m.spacing * (wide ? 7 : 4),
    paddingBottom: m.spacing * 8,
    gap: m.spacing * 6,
  });
}

// Wrap on the width left by the navigation rail, including in split view.
export function columns<M>(h: ThemedH<M>) {
  return h.view.style({
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: m.spacing * 6,
  });
}

export function column<M>(h: ThemedH<M>) {
  return h.view.style({
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: m.spacing * 84,
    gap: m.spacing * 6,
  });
}

export function panel<M>(h: ThemedH<M>) {
  return h.view.style({
    backgroundColor: h.reads.theme.surface,
    borderRadius: m.radiusSurface,
    padding: m.spacing * (h.reads.theme.isWide ? 5 : 4),
    gap: m.spacing * 4,
  });
}

export function row<M>(h: ThemedH<M>) {
  return h.view.style({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: m.spacing * 2,
  });
}

export function choices<M>(h: ThemedH<M>) {
  return h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 });
}

export function reading<M>(h: ThemedH<M>) {
  return Typography.metric(h, { size: 'display' }).style({ flexShrink: 1 });
}

export function choice<M>(
  h: ThemedH<M>,
  options: {
    readonly label: string;
    readonly accessibleName?: string;
    readonly selected: boolean;
    readonly onPress: M;
  },
) {
  const { selected } = options;
  return button(h, {
    element: h.view.forward((node) =>
      node.prop('accessibilityState', { selected }).style({
        minHeight: m.controlHeight,
        minWidth: m.controlHeight,
        // Reserve the check's width so selecting a preset never reflows the row.
        paddingHorizontal: selected ? m.spacing * 2 - m.hairline : m.spacing * 5,
      }),
    ),
    label: options.label,
    accessibleName: options.accessibleName,
    variant: selected ? 'secondary' : 'ghost',
    icon: selected ? Check : undefined,
    onPress: options.onPress,
  });
}

export function stepper<M>(
  h: ThemedH<M>,
  options: {
    readonly name: string;
    readonly value: number;
    readonly min: number;
    readonly max?: number;
    readonly step?: number;
    readonly onChange: (value: number) => M;
  },
) {
  const { value, min, max, step = 1, name, onChange } = options;
  const t = h.reads.theme;
  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
    iconButton(h, {
      ariaLabel: `Decrease ${name}`,
      size: 'xl',
      variant: 'secondary',
      corners: 'circle',
      disabled: atMin,
      onPress: onChange(Math.max(min, value - step)),
    }).children(icon(h, { icon: Minus, size: m.textTitle, color: atMin ? t.disabledFg : t.fg })),
    reading(h).style({ minWidth: m.controlHeight, textAlign: 'center' }).children(String(value)),
    iconButton(h, {
      ariaLabel: `Increase ${name}`,
      size: 'xl',
      variant: 'secondary',
      corners: 'circle',
      disabled: atMax,
      onPress: onChange(max === undefined ? value + step : Math.min(max, value + step)),
    }).children(icon(h, { icon: Plus, size: m.textTitle, color: atMax ? t.disabledFg : t.fg })),
  );
}

export function switchRow<M>(
  h: ThemedH<M>,
  options: {
    readonly label: string;
    readonly description?: string;
    readonly checked: boolean;
    readonly onToggle: (checked: boolean) => M;
  },
) {
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 3 }).children(
    h.view
      .style({ flex: 1, gap: m.spacing })
      .children(
        Typography.large(h).children(options.label),
        options.description !== undefined && Typography.muted(h).children(options.description),
      ),
    switchControl(h, {
      key: options.label,
      attrs: { 'aria-label': options.label, 'aria-description': options.description },
      checked: options.checked,
      onToggle: options.onToggle,
    }),
  );
}
