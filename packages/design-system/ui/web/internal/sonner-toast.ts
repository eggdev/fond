import type { SonnerFrame, SonnerShift } from '@repo/design-system/ui/sonner-geometry';
import * as UiSonnerIcons from '@repo/design-system/ui/sonner-icons';
import type {
  SonnerActionEvent,
  SonnerButton,
  SonnerIcons,
  SonnerStored,
  SonnerType,
} from '@repo/design-system/ui/sonner-options';
import { toastFrame } from '@repo/design-system/ui/sonner-scene';
import type { SonnerScene } from '@repo/design-system/ui/sonner-scene';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import type { SonnerEntry } from '@repo/design-system/ui/sonner-state';
import { sonner } from '@repo/design-system/ui/styles/sonner';
import { sonnerWeb } from '@repo/design-system/ui/web/internal/sonner-motion.stylex';
import * as SonnerMounts from '@repo/design-system/ui/web/internal/sonner-mounts';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Message = typeof SonnerState.SonnerMessage.Type;
type SonnerHost = Html.H<Message>;
type Content = View.Children<Message, never>[number];

/** Everything the parts of one toast read. */
type Part = {
  readonly h: SonnerHost;
  readonly scene: SonnerScene;
  readonly entry: SonnerEntry;
  readonly frame: SonnerFrame;
  readonly styled: boolean;
  readonly dismissible: boolean;
  /** The class of a child of the card, which fades out in a closed stack behind the front. */
  readonly child: string;
};

/** The point where Sonner's `never`-typed view functions meet the host's `h`. */
const accepts = (fn: (h: never) => unknown): fn is (h: SonnerHost) => Content =>
  typeof fn === 'function';
/** A string, or what a view function draws. */
function drawn(h: SonnerHost, value: SonnerStored | null | undefined): Content {
  if (typeof value === 'function') {
    return accepts(value) ? value(h) : null;
  }
  return value;
}
const isButton = (value: unknown): value is SonnerButton =>
  typeof value === 'object' && value !== null && 'label' in value;

function actionEvent(): SonnerActionEvent {
  let prevented = false;
  return {
    get defaultPrevented() {
      return prevented;
    },
    preventDefault: () => {
      prevented = true;
    },
  };
}

/** The colors `richColors` gives a type of toast. */
function richStyle(type: SonnerType | undefined) {
  return Match.value(type).pipe(
    Match.when('success', () => sonner.success),
    Match.when('info', () => sonner.info),
    Match.when('warning', () => sonner.warning),
    Match.when('error', () => sonner.error),
    Match.orElse(() => null),
  );
}

/** The icon the Toaster sets for a type of toast: a node, `null` for none, or unset. */
type IconType = 'success' | 'info' | 'warning' | 'error' | 'loading';
const isIconType = (type: SonnerType | undefined): type is IconType =>
  type === 'success' ||
  type === 'info' ||
  type === 'warning' ||
  type === 'error' ||
  type === 'loading';
function typeIconOf(icons: SonnerIcons<never>, type: SonnerType | undefined) {
  return isIconType(type) ? icons[type] : undefined;
}

const shift = ({ px, pct }: SonnerShift) => (pct === 0 ? `${px}px` : `calc(${px}px + ${pct}%)`);
const BARS = globalThis.Array.from({ length: 12 }, (_, bar) => bar);

function spinner(h: SonnerHost, visible: boolean, icon: SonnerStored | undefined): Content {
  if (icon !== undefined) {
    return h.div
      .class(stylex.props(sonnerWeb.loader, !visible && sonnerWeb.loaderHidden).className)
      .attr('data-visible', String(visible))
      .children(drawn(h, icon));
  }
  return h.div
    .class(stylex.props(sonnerWeb.loadingWrapper, !visible && sonnerWeb.loadingGone).className)
    .attr('data-visible', String(visible))
    .children(
      h.div.class(stylex.props(sonnerWeb.spinner).className).children(
        BARS.map((bar) =>
          h.div
            .key(`bar-${bar}`)
            .class(stylex.props(sonnerWeb.bar).className)
            .style({
              transform: `rotate(${bar === 0 ? 0.0001 : bar * 30}deg) translate(146%)`,
              animationDelay: `${-1.2 + bar * 0.1}s`,
            }),
        ),
      ),
    );
}

function typeMark(h: SonnerHost, type: SonnerType | undefined, fade: boolean): Content {
  const mark = UiSonnerIcons.sonnerMark(type);
  if (mark === undefined) {
    return null;
  }
  return h.svg
    .attrs({
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: mark.viewBox,
      fill: 'currentColor',
      height: '20',
      width: '20',
      'aria-hidden': 'true',
    })
    .class(stylex.props(sonner.iconMark, fade && sonnerWeb.iconFade).className)
    .children(h.path.attrs({ 'fill-rule': 'evenodd', d: mark.path, 'clip-rule': 'evenodd' }));
}

function cross(h: SonnerHost): Content {
  return h.svg
    .attrs({
      xmlns: 'http://www.w3.org/2000/svg',
      width: '12',
      height: '12',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    })
    .children(
      UiSonnerIcons.sonnerCross.map(([x1, y1, x2, y2]) => h.line.attrs({ x1, y1, x2, y2 })),
    );
}

/** The inline style of a toast: the frame's transform, opacity and height, and how they tween. */
function frameStyle(entry: SonnerEntry, frame: SonnerFrame) {
  const lifted = `translateY(${shift(frame.y)})`;
  const resting = frame.scale === 1 ? lifted : `${lifted} scale(${frame.scale})`;
  const base = {
    opacity: String(frame.opacity),
    height: frame.height === undefined ? undefined : `${frame.height}px`,
  };
  if (frame.motion === 'drag') {
    const drag = `translateY(${frame.swipe.y}px) translateX(${frame.swipe.x}px)`;
    return { ...base, transform: `${resting} ${drag}`, transitionProperty: 'none' };
  }
  if (frame.motion === 'swipe-out' && frame.swipeOutShift !== undefined) {
    const sideways = entry.swipeDirection === 'left' || entry.swipeDirection === 'right';
    return {
      ...base,
      transform: `${lifted} translate${sideways ? 'X' : 'Y'}(${shift(frame.swipeOutShift)})`,
      transitionProperty: 'transform, opacity',
      transitionDuration: 'var(--speed-regular)',
      transitionTimingFunction: 'ease-out',
    };
  }
  if (frame.motion === 'leave') {
    return {
      ...base,
      transform: resting,
      transitionDuration:
        'var(--speed-drawer), var(--speed-regular), var(--speed-slow), var(--speed-regular)',
    };
  }
  return { ...base, transform: resting };
}

function closeButton({ h, scene, entry, frame, styled, dismissible }: Part) {
  const { toast } = entry;
  const { options } = scene;
  const wanted = toast.closeButton ?? options.closeButton ?? options.toastOptions?.closeButton;
  if (!wanted || toast.jsx || toast.type === 'loading') {
    return null;
  }
  const hide = frame.contentHidden && styled;
  const mark = options.icons?.close;
  return h.button
    .key('close')
    .attrs({
      type: 'button',
      'aria-label': options.closeButtonAriaLabel ?? 'Close toast',
      'data-disabled': 'false',
      'data-close-button': 'true',
    })
    .class(
      stylex.props(sonner.close, sonnerWeb.closeButton, hide && sonnerWeb.childHidden).className,
    )
    .on('click', () =>
      dismissible ? SonnerState.SonnerMessage.PressedClose({ id: toast.id }) : undefined,
    )
    .children(mark === undefined ? cross(h) : drawn(h, mark));
}

/** The leading icon: a spinner while loading or promised, else the icon or the mark of the type. */
function iconBlock({ h, scene, entry, child }: Part) {
  const { toast } = entry;
  const icons = scene.options.icons ?? {};
  const typeIcon = typeIconOf(icons, toast.type);
  const wanted =
    Boolean(toast.type || toast.icon || toast.promise) &&
    toast.icon !== null &&
    (typeIcon !== null || Boolean(toast.icon));
  if (!wanted) {
    return null;
  }
  const loading = toast.type === 'loading';
  const own = toast.icon ? drawn(h, toast.icon) : null;
  let lead: Content = null;
  if (loading) {
    lead = own ?? spinner(h, true, icons.loading);
  } else if (toast.promise) {
    lead = spinner(h, false, icons.loading);
  }
  const named = toast.icon || typeIcon ? drawn(h, toast.icon || typeIcon) : null;
  return h.div
    .key('icon')
    .attr('data-icon', '')
    .class(stylex.props(sonner.icon).className, child)
    .children(lead, !loading && (named ?? typeMark(h, toast.type, Boolean(toast.promise))));
}

function contentBlock({ h, scene, entry, child }: Part) {
  const { toast } = entry;
  const { toastOptions } = scene.options;
  return h.div
    .key('content')
    .attr('data-content', '')
    .class(stylex.props(sonner.content).className, child)
    .children(
      h.div
        .key('title')
        .attr('data-title', '')
        .class(stylex.props(sonner.title).className)
        .children(drawn(h, toast.jsx ?? toast.title)),
      toast.description &&
        h.div
          .key('description')
          .attr('data-description', '')
          .class(
            stylex.props(sonner.description).className,
            toastOptions?.descriptionClassName,
            toast.descriptionClassName,
          )
          .children(drawn(h, toast.description)),
    );
}

/** The cancel button, or the view the caller drew. */
function cancelBlock({ h, entry, child, dismissible }: Part) {
  const { cancel, id } = { cancel: entry.toast.cancel, id: entry.toast.id };
  if (!isButton(cancel)) {
    return drawn(h, cancel);
  }
  return h.button
    .key('cancel')
    .attrs({ type: 'button', 'data-button': 'true', 'data-cancel': 'true' })
    .class(stylex.props(sonner.button, sonner.cancel, sonnerWeb.button).className, child)
    .on('click', () => {
      if (dismissible) {
        cancel.onClick?.(actionEvent());
      }
      return dismissible ? SonnerState.SonnerMessage.Closed({ id, reason: 'quiet' }) : undefined;
    })
    .children(cancel.label);
}

/** The action button, or the view the caller drew. A handler that prevents the default keeps the toast. */
function actionBlock({ h, entry, child }: Part) {
  const { action, id } = { action: entry.toast.action, id: entry.toast.id };
  if (!isButton(action)) {
    return drawn(h, action);
  }
  return h.button
    .key('action')
    .attrs({ type: 'button', 'data-button': 'true', 'data-action': 'true' })
    .class(stylex.props(sonner.button, sonnerWeb.button).className, child)
    .on('click', () => {
      const event = actionEvent();
      action.onClick?.(event);
      return event.defaultPrevented
        ? undefined
        : SonnerState.SonnerMessage.Closed({ id, reason: 'quiet' });
    })
    .children(action.label);
}

/** One toast: its card, its icon, its text and its buttons, and where the stack puts it. */
export function sonnerToast(h: SonnerHost, scene: SonnerScene, entry: SonnerEntry, index: number) {
  const { options, model, position } = scene;
  const { toast } = entry;
  const [side, edge] = position.split('-');
  const dismissible = toast.dismissible !== false;
  const styled = !toast.jsx;
  const frame = toastFrame(scene, entry, index);
  const hidden = frame.contentHidden && styled;
  const part: Part = {
    h,
    scene,
    entry,
    frame,
    styled,
    dismissible,
    child: stylex.props(sonnerWeb.child, hidden && sonnerWeb.childHidden).className ?? '',
  };
  const card = styled ? sonner.toast : undefined;
  const rich = (toast.richColors ?? options.richColors) ? richStyle(toast.type) : undefined;
  return h.li
    .attrs({
      tabindex: '0',
      'data-sonner-toast': '',
      'data-styled': String(styled),
      'data-mounted': String(entry.mounted),
      'data-removed': String(entry.removed),
      'data-visible': String(frame.interactive),
      'data-index': String(index),
      'data-front': String(index === 0),
      'data-swiping': String(entry.swiping),
      'data-dismissible': String(dismissible),
      'data-swipe-out': String(entry.swipeOut),
      'data-expanded': String(frame.height !== undefined && model.expanded),
      'data-type': toast.type,
      'data-testid': toast.testId,
      'data-y-position': side,
      'data-x-position': edge,
    })
    .class(
      stylex.props(
        card,
        card && (toast.invert ?? options.invert) && sonner.invert,
        card && rich,
        sonnerWeb.toast,
        styled && sonnerWeb.phoneWidth,
        side === 'top' ? sonnerWeb.toastTop : sonnerWeb.toastBottom,
        edge === 'left' && sonnerWeb.toastLeft,
        edge === 'right' && sonnerWeb.toastRight,
        edge === 'center' && sonnerWeb.toastCenter,
        !frame.interactive && sonnerWeb.hidden,
      ).className,
      options.className,
      toast.className,
      options.toastOptions?.className,
    )
    .style({ zIndex: String(scene.length - index), ...frameStyle(entry, frame) })
    .onMount(
      SonnerMounts.sonnerToastMount({
        id: toast.id,
        mounted: entry.mounted,
        rev: entry.rev,
        dismissible,
        disabled: toast.type === 'loading',
        directions: scene.directions,
        swipeOut: entry.swipeOut,
      }),
    )
    .children(
      closeButton(part),
      iconBlock(part),
      contentBlock(part),
      cancelBlock(part),
      actionBlock(part),
    );
}
