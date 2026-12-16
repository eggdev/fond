import type { SchedulingColor } from '@repo/design-system/ui/event-calendar-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import type { LoadingShape } from '@repo/design-system/ui/scheduling-time';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

/** The class name of the styles, as the elements take it. */
export const cls = (...styles: ReadonlyArray<stylex.StaticStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** `aria-pressed` and `aria-expanded` take the words `true` and `false`. */
export const flag = (on: boolean) => (on ? 'true' : 'false');

const fills = { 1: s.color1, 2: s.color2, 3: s.color3, 4: s.color4, 5: s.color5 } as const;
export const fill = (color: SchedulingColor) => fills[color];

/** A small round swatch of a chart color. */
export function dot<M>(h: Html.H<M>, color: SchedulingColor) {
  return h.span.attr('aria-hidden', 'true').class(cls(s.dot, fill(color)));
}

/** The Today, Previous and Next controls, the title, then `views` and `extra` on the right. */
export function toolbar<M>(
  h: Html.H<M>,
  options: {
    readonly title: string;
    readonly today: M;
    readonly step: (direction: number) => M;
    readonly views: ReadonlyArray<{
      readonly label: string;
      readonly active: boolean;
      readonly press: M;
    }>;
    readonly viewsLabel: string;
    /** Today, Previous and Next, in the caller's words. */
    readonly words: { readonly today: string; readonly previous: string; readonly next: string };
    readonly extra: ReadonlyArray<ReturnType<Html.H<M>['button']['attr']>>;
  },
) {
  const nav = (direction: number, label: string, icon: typeof ChevronLeft) =>
    iconButton(h, { variant: 'ghost', size: 'sm', onPress: options.step(direction) })
      .attr('aria-label', label)
      .children(uiIcon(h, { icon, size: 16 }));
  return h.div.class(cls(s.toolbar)).children(
    h.div.class(cls(s.group)).children(
      button(h, {
        variant: 'secondary',
        size: 'sm',
        label: options.words.today,
        onPress: options.today,
      }),
      nav(-1, options.words.previous, ChevronLeft),
      nav(1, options.words.next, ChevronRight),
    ),
    h.div.class(cls(s.title)).attr('aria-live', 'polite').children(options.title),
    h.div
      .class(cls(s.group))
      .attrs({ role: 'group', 'aria-label': options.viewsLabel })
      .children(
        options.views.map((view) =>
          button(h, {
            variant: view.active ? 'secondary' : 'ghost',
            size: 'sm',
            label: view.label,
            onPress: view.press,
          }).attr('aria-pressed', flag(view.active)),
        ),
      ),
    ...options.extra,
  );
}

/** The panel under a calendar or a chart that describes the event or the task being inspected. */
export function detail<M>(
  h: Html.H<M>,
  options: {
    readonly color: SchedulingColor;
    readonly title: string;
    readonly lines: ReadonlyArray<string>;
    readonly close: M;
    /** Close, and the panel's name with `{title}` filled in. */
    readonly words: { readonly close: string; readonly details: string };
  },
) {
  return h.div
    .class(cls(s.detail))
    .attrs({
      role: 'status',
      'aria-label': fillLabel(options.words.details, { title: options.title }),
    })
    .children(
      h.div.class(cls(s.detailHead)).children(
        dot(h, options.color),
        h.span.class(cls(s.detailTitle)).children(options.title),
        button(h, {
          variant: 'ghost',
          size: 'sm',
          label: options.words.close,
          onPress: options.close,
        }),
      ),
      options.lines.map((line) => h.div.class(cls(s.detailMeta)).children(line)),
    );
}

/** Placeholder rows where the grid will be, named for a screen reader. */
/** The grid's loading state: a block per heading and row, in the loaded grid's shape. Skeleton heights are spacing steps of 4px. */
export function loadingBody<M>(h: Html.H<M>, label: string, shape: LoadingShape) {
  return h.div
    .attrs({ role: 'status', 'aria-busy': 'true', 'aria-label': label })
    .class(cls(s.loading))
    .children(
      shape.head !== 0 && skeleton(h, { height: shape.head / 4 }).key('head'),
      globalThis.Array.from({ length: shape.rows }, (_, index) =>
        skeleton(h, { height: shape.row / 4 }).key(`row-${index}`),
      ),
    );
}
