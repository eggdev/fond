import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import type { CalendarDay } from '@repo/design-system/ui/calendar-grid';
import type {
  CalendarLabels,
  DateLib,
  DayModifiers,
} from '@repo/design-system/ui/calendar-options';
import type { CalendarMessage } from '@repo/design-system/ui/calendar-state';
import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight } from 'lucide';

// react-day-picker's components on native, as far as a phone draws them: a
// part is a view, a text or a pressable, with its style, props and children.

/** The `h` a native calendar part draws with. */
export type NativeCalendarH = ThemedH<CalendarMessage>;
/** What a native calendar part view returns: one element. */
export type NativeCalendarContent = Exclude<
  Native.NoTextInput<CalendarMessage>,
  ReadonlyArray<unknown> | false | null | undefined
>;
/** A child of a part: an element, or text inside a text part. */
export type NativeCalendarChild = NativeCalendarContent | string | false | null | undefined;

/** What a part gets: its style, native props, press and drawn children. */
export type NativePartProps = {
  readonly key?: string | undefined;
  readonly style: Native.TextStyle;
  readonly props: Readonly<globalThis.Record<string, unknown>>;
  readonly onPress?: CalendarMessage | undefined;
  readonly disabled?: boolean | undefined;
  readonly children: ReadonlyArray<NativeCalendarChild>;
};
type NativeDayPartProps = NativePartProps & {
  readonly day: CalendarDay;
  readonly modifiers: DayModifiers;
};
type NativeChevronProps = {
  readonly orientation: 'left' | 'right';
  readonly disabled?: boolean | undefined;
};
export type NativeDayPickerContext = {
  readonly components: ResolvedNativeComponents;
  readonly defaults: ResolvedNativeComponents;
  readonly labels: CalendarLabels;
  readonly dateLib: DateLib;
};
type PartView<P> = (
  h: NativeCalendarH,
  props: P,
  dp: NativeDayPickerContext,
) => NativeCalendarContent;

/** The parts a native caller can redraw, keyed like react-day-picker's components. */
export type NativeCalendarComponents = {
  readonly CaptionLabel?: PartView<NativePartProps> | undefined;
  readonly Chevron?: PartView<NativeChevronProps> | undefined;
  readonly Day?: PartView<NativeDayPartProps> | undefined;
  readonly DayButton?: PartView<NativeDayPartProps> | undefined;
  readonly Footer?: PartView<NativePartProps> | undefined;
  readonly Weekday?: PartView<NativePartProps> | undefined;
};
export type ResolvedNativeComponents = {
  readonly [K in keyof NativeCalendarComponents]-?: NonNullable<NativeCalendarComponents[K]>;
};

const elements = (children: ReadonlyArray<NativeCalendarChild>) =>
  children.filter(
    (child): child is NativeCalendarContent | false | null | undefined => typeof child !== 'string',
  );

/** A view part: its key, props, style and children (text belongs in a text part). */
export function renderView(h: NativeCalendarH, props: NativePartProps) {
  const view = h.view
    .props(props.props)
    .style(props.style)
    .children(...elements(props.children));
  return props.key === undefined ? view : view.key(props.key);
}

/** A text part. */
export function renderText(h: NativeCalendarH, props: NativePartProps) {
  const text = h.text
    .props(props.props)
    .style(props.style)
    .children(...props.children);
  return props.key === undefined ? text : text.key(props.key);
}

/** A pressable part: `onPress` fires unless it is disabled. */
export function renderPressable(h: NativeCalendarH, props: NativePartProps) {
  const pressable = Pressable(h, { onPress: props.onPress, props: { disabled: props.disabled } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .props(props.props)
    .style(props.style)
    .children(...elements(props.children));
  return props.key === undefined ? pressable : pressable.key(props.key);
}

export const nativeRdpComponents: ResolvedNativeComponents = {
  CaptionLabel: renderText,
  Chevron: (h, { orientation, disabled }) =>
    icon(h, {
      icon: orientation === 'left' ? ChevronLeft : ChevronRight,
      size: 16,
      color: disabled === true ? h.reads.theme.fgMuted : h.reads.theme.fg,
    }),
  Day: renderView,
  DayButton: renderPressable,
  Footer: renderText,
  Weekday: renderText,
};
