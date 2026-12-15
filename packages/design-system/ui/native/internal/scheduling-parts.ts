import { Pressable } from '@effect/ui-native/kit';
import type { SchedulingColor } from '@repo/design-system/ui/event-calendar-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { button } from '@repo/design-system/ui/native/styles/button';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { LoadingShape } from '@repo/design-system/ui/scheduling-time';
import { ChevronLeft, ChevronRight } from 'lucide';

type Styles = ReturnType<typeof scheduling>;
type Part = { readonly view: object; readonly text: object };

/** A text element's style: the layout of its box and the font. */
export const textStyle = (...parts: ReadonlyArray<Part | false>) =>
  Object.assign({}, ...parts.flatMap((part) => (part === false ? [] : [part.view, part.text])));

export const fills = (st: Styles) =>
  ({
    1: st.color1.view,
    2: st.color2.view,
    3: st.color3.view,
    4: st.color4.view,
    5: st.color5.view,
  }) as const;

/** A small round swatch of a chart color. */
export function dot<M>(h: ThemedH<M>, color: SchedulingColor) {
  const st = scheduling(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style({ ...st.dot.view, ...fills(st)[color] });
}

/** A pressable that reads as a button with a name and, when it can be selected, whether it is. */
export function press<M>(h: ThemedH<M>, onPress: M, label: string, selected?: boolean) {
  const pressable = Pressable(h, { onPress, props: { pressedStyle: { opacity: 0.8 } } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label);
  return selected === undefined ? pressable : pressable.prop('accessibilityState', { selected });
}

/** The Today, Previous and Next controls, the title, then `views` and `extra` on the right. */
export function toolbar<M>(
  h: ThemedH<M>,
  options: {
    readonly title: string;
    readonly today: M;
    readonly step: (direction: number) => M;
    readonly views: ReadonlyArray<{
      readonly label: string;
      readonly active: boolean;
      readonly press: M;
    }>;
    readonly extra: ReadonlyArray<ReturnType<typeof uiButton<M>>>;
    /** Today, Previous and Next, in the caller's words. */
    readonly words: { readonly today: string; readonly previous: string; readonly next: string };
  },
) {
  const st = scheduling(h.reads.theme);
  const nav = (direction: number, label: string, icon: typeof ChevronLeft) =>
    iconButton(h, { variant: 'ghost', size: 'sm', onPress: options.step(direction) })
      .prop('accessibilityLabel', label)
      .children(uiIcon(h, { icon, size: 16 }));
  return h.view.style(st.toolbar.view).children(
    h.view.style(st.group.view).children(
      uiButton(h, {
        variant: 'secondary',
        size: 'sm',
        label: options.words.today,
        onPress: options.today,
      }),
      nav(-1, options.words.previous, ChevronLeft),
      nav(1, options.words.next, ChevronRight),
    ),
    h.text
      .style(textStyle(st.title))
      .prop('accessibilityLiveRegion', 'polite')
      .children(options.title),
    h.view.style(st.group.view).children(
      options.views.map((view) => {
        const look = button(h.reads.theme);
        const tone = view.active ? look.secondary : look.ghost;
        return press(h, view.press, view.label, view.active)
          .key(view.label)
          .style({ ...look.base.view, ...tone.view, ...look.sm.view })
          .children(
            h.text.style({ ...look.base.text, ...tone.text, ...look.sm.text }).children(view.label),
          );
      }),
    ),
    ...options.extra,
  );
}

/** The panel under a calendar or a chart that describes the event or the task being inspected. */
export function detail<M>(
  h: ThemedH<M>,
  options: {
    readonly color: SchedulingColor;
    readonly title: string;
    readonly lines: ReadonlyArray<string>;
    readonly close: M;
    /** Close, and the panel's name with `{title}` filled in. */
    readonly words: { readonly close: string; readonly details: string };
  },
) {
  const st = scheduling(h.reads.theme);
  return h.view
    .style(st.detail.view)
    .prop('accessibilityLabel', fillLabel(options.words.details, { title: options.title }))
    .children(
      h.view.style(st.detailHead.view).children(
        dot(h, options.color),
        h.text.style(textStyle(st.detailTitle)).children(options.title),
        uiButton(h, {
          variant: 'ghost',
          size: 'sm',
          label: options.words.close,
          onPress: options.close,
        }),
      ),
      options.lines.map((line) => h.text.style(textStyle(st.detailMeta)).children(line)),
    );
}

/** Placeholder rows where the grid will be, named for a screen reader. */
/** The grid's loading state: a block per heading and row, in the loaded grid's shape. Skeleton heights are spacing steps of 4pt. */
export function loadingBody<M>(h: ThemedH<M>, label: string, shape: LoadingShape) {
  const st = scheduling(h.reads.theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', label)
    .prop('accessibilityState', { busy: true })
    .style(st.loading.view)
    .children(
      shape.head !== 0 && skeleton(h, { height: shape.head / 4 }).key('head'),
      globalThis.Array.from({ length: shape.rows }, (_, index) =>
        skeleton(h, { height: shape.row / 4 }).key(`row-${index}`),
      ),
    );
}
