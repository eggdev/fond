import { ActivityIndicator, Animation, Pan, Pressable } from '@effect/ui-native/kit';
import type { Gesture } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { sonner as sonnerStyles } from '@repo/design-system/ui/native/styles/sonner';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import type { SonnerFrame, SonnerShift } from '@repo/design-system/ui/sonner-geometry';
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
import { CircleCheck, Info, OctagonAlert, TriangleAlert, X } from 'lucide';

type Message = typeof SonnerState.SonnerMessage.Type;
type Host = ThemedH<Message>;
type Content = Native.NoTextInput<Message>;
type Styles = ReturnType<typeof sonnerStyles>;

/** The height a toast is taken to have before it reports its own, so it can slide in. */
const ESTIMATE = 60;

const accepts = (fn: (h: never) => unknown): fn is (h: Host) => Content => typeof fn === 'function';
/** What a view function draws, or a string as a text in `tone`. */
function drawn(
  h: Host,
  value: SonnerStored | null | undefined,
  tone: Native.TextStyle = {},
): Content {
  if (typeof value === 'function') {
    return accepts(value) ? value(h) : null;
  }
  return value === undefined || value === null ? null : h.text.style(tone).children(value);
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

const shiftPx = ({ px, pct }: SonnerShift, extent: number) => px + (pct * extent) / 100;
const marks = { success: CircleCheck, info: Info, warning: TriangleAlert, error: OctagonAlert };
const isMark = (type: SonnerType | undefined): type is keyof typeof marks =>
  type === 'success' || type === 'info' || type === 'warning' || type === 'error';

/** The colors of `richColors` for a type of toast. */
function rich(styles: Styles, type: SonnerType | undefined) {
  return isMark(type) ? styles[type] : undefined;
}

/**
 * Where the stack puts a toast, as the transform that Animation draws. React
 * Native scales about the centre, so a scaled toast is moved to keep the edge
 * the stack grows from, as the library's `transform-origin` does.
 */
function transformOf(frame: SonnerFrame, entry: SonnerEntry, top: boolean, height: number) {
  const lift = shiftPx(frame.y, height);
  if (frame.motion === 'swipe-out' && frame.swipeOutShift !== undefined) {
    const sideways = entry.swipeDirection === 'left' || entry.swipeDirection === 'right';
    return sideways
      ? [
          { translateY: lift },
          { translateX: shiftPx(frame.swipeOutShift, SonnerGeometry.sonner.width) },
        ]
      : [{ translateY: lift + shiftPx(frame.swipeOutShift, height) }];
  }
  const anchor = ((top ? -1 : 1) * (1 - frame.scale) * height) / 2;
  const resting = { translateY: lift + anchor };
  const scaled = { scale: frame.scale };
  if (frame.motion === 'drag') {
    return [
      { translateY: resting.translateY + frame.swipe.y },
      { translateX: frame.swipe.x },
      scaled,
    ];
  }
  return [resting, scaled];
}

function transitionOf(frame: SonnerFrame, reduced: boolean | undefined) {
  if (reduced === true || frame.motion === 'drag') {
    return Animation.immediate;
  }
  return Animation.timing({ duration: frame.motion === 'swipe-out' ? 200 : 300 });
}

type IconType = 'success' | 'info' | 'warning' | 'error' | 'loading';
const isIconType = (type: SonnerType | undefined): type is IconType =>
  isMark(type) || type === 'loading';
const typeIconOf = (icons: SonnerIcons<never>, type: SonnerType | undefined) =>
  isIconType(type) ? icons[type] : undefined;

/** The leading icon: a spinner while loading, else the icon the caller drew or the mark of the type. */
function iconBlock(h: Host, entry: SonnerEntry, scene: SonnerScene, styles: Styles) {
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
  const color = h.reads.theme.bg;
  const tone = { color };
  const named = toast.icon || typeIcon ? drawn(h, toast.icon || typeIcon, tone) : null;
  let lead: Content = named;
  if (toast.type === 'loading') {
    const own = toast.icon ? drawn(h, toast.icon, tone) : null;
    const loader = icons.loading === undefined ? null : drawn(h, icons.loading, tone);
    lead = own ?? loader ?? ActivityIndicator(h, { props: { size: 16, color, animating: true } });
  } else if (named === null && isMark(toast.type)) {
    lead = icon(h, { icon: marks[toast.type], size: 16, color });
  }
  return h.view.key('icon').style(styles.icon.view).children(lead);
}

function textBlock(h: Host, entry: SonnerEntry, styles: Styles, color: string | undefined) {
  const { toast } = entry;
  const tone = { ...styles.toast.text, ...(color === undefined ? {} : { color }) };
  return h.view
    .key('content')
    .style(styles.content.view)
    .children(
      drawn(h, toast.jsx ?? toast.title, { ...tone, ...styles.title.text }),
      Boolean(toast.description) &&
        h.view
          .key('description')
          .style(styles.description.view)
          .children(drawn(h, toast.description, { ...tone, ...styles.description.text })),
    );
}

function buttonBlock(
  h: Host,
  styles: Styles,
  spec: { readonly key: string; readonly label: string; readonly cancel: boolean },
  onPress: () => Message | undefined,
) {
  const tone = spec.cancel ? styles.cancel : undefined;
  return Pressable(h, { onPress, props: { pressedStyle: { opacity: 0.8 } } })
    .key(spec.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', spec.label)
    .style({ ...styles.button.view, ...tone?.view })
    .children(h.text.style({ ...styles.button.text, ...tone?.text }).children(spec.label));
}

function cancelBlock(h: Host, entry: SonnerEntry, styles: Styles, dismissible: boolean) {
  const { cancel, id } = { cancel: entry.toast.cancel, id: entry.toast.id };
  if (!isButton(cancel)) {
    return drawn(h, cancel, styles.toast.text);
  }
  return buttonBlock(h, styles, { key: 'cancel', label: cancel.label, cancel: true }, () => {
    if (dismissible) {
      cancel.onClick?.(actionEvent());
    }
    return dismissible ? SonnerState.SonnerMessage.Closed({ id, reason: 'quiet' }) : undefined;
  });
}

/** The action button, or the view the caller drew. A handler that prevents the default keeps the toast. */
function actionBlock(h: Host, entry: SonnerEntry, styles: Styles) {
  const { action, id } = { action: entry.toast.action, id: entry.toast.id };
  if (!isButton(action)) {
    return drawn(h, action, styles.toast.text);
  }
  return buttonBlock(h, styles, { key: 'action', label: action.label, cancel: false }, () => {
    const event = actionEvent();
    action.onClick?.(event);
    return event.defaultPrevented
      ? undefined
      : SonnerState.SonnerMessage.Closed({ id, reason: 'quiet' });
  });
}

function closeBlock(h: Host, entry: SonnerEntry, scene: SonnerScene, styles: Styles) {
  const { toast } = entry;
  const { options } = scene;
  const wanted = toast.closeButton ?? options.closeButton ?? options.toastOptions?.closeButton;
  if (!wanted || toast.jsx || toast.type === 'loading') {
    return null;
  }
  const mark = options.icons?.close;
  return Pressable(h, {
    onPress:
      toast.dismissible === false
        ? undefined
        : SonnerState.SonnerMessage.PressedClose({ id: toast.id }),
    props: { hitSlop: 8 },
  })
    .key('close')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.closeButtonAriaLabel ?? 'Close toast')
    .style({ ...styles.close.view, transform: [{ translateX: -7 }, { translateY: -7 }] })
    .children(
      mark === undefined
        ? icon(h, { icon: X, size: 12, color: h.reads.theme.bg })
        : drawn(h, mark, styles.close.text),
    );
}

/** The swipe of a toast: a drag along an allowed direction follows the finger, and a far or fast one dismisses. */
function swipeHandlers(scene: SonnerScene, entry: SonnerEntry) {
  const { id } = entry.toast;
  const amounts = (dx: number, dy: number) => {
    const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    return {
      axis,
      x: axis === 'x' ? SonnerGeometry.sonnerSwipeAmount('x', dx, scene.directions) : 0,
      y: axis === 'y' ? SonnerGeometry.sonnerSwipeAmount('y', dy, scene.directions) : 0,
    } as const;
  };
  return {
    props: { threshold: 5, capture: false },
    onStart: () => SonnerState.SonnerMessage.SwipeStart({ id }),
    onMove: ({ dx, dy }: Gesture) => {
      const { x, y } = amounts(dx, dy);
      return SonnerState.SonnerMessage.SwipeMove({ id, x, y });
    },
    onEnd: ({ dx, dy, vx, vy }: Gesture) => {
      const { axis, x, y } = amounts(dx, dy);
      const distance = axis === 'x' ? x : y;
      const velocity = Math.abs(axis === 'x' ? vx : vy);
      // The geometry reads a time: the distance at this speed took that long.
      const elapsed = velocity === 0 ? Number.POSITIVE_INFINITY : Math.abs(distance) / velocity;
      return SonnerGeometry.sonnerSwipeDismisses(axis, distance, elapsed, scene.directions)
        ? SonnerState.SonnerMessage.SwipedAway({
            id,
            direction: SonnerGeometry.sonnerSwipeWay(axis, distance),
          })
        : SonnerState.SonnerMessage.SwipeCancel({ id });
    },
    onCancel: () => SonnerState.SonnerMessage.SwipeCancel({ id }),
  };
}

/** The colors of a toast: those of its type under `richColors`, or the inverted ones. */
function lookOf(styles: Styles, scene: SonnerScene, entry: SonnerEntry) {
  const { toast } = entry;
  const { options } = scene;
  const styled = !toast.jsx;
  const inverted = styled && (toast.invert ?? options.invert) === true;
  const rule = (toast.richColors ?? options.richColors) ? rich(styles, toast.type) : undefined;
  let palette: Styles['invert'] | undefined;
  if (inverted) {
    palette = styles.invert;
  } else if (styled) {
    palette = rule;
  }
  return { view: palette?.view, color: palette?.text.color };
}

/** The card: its look, its measured height, and the press and the swipe that act on it. */
function cardView(h: Host, scene: SonnerScene, entry: SonnerEntry, frame: SonnerFrame) {
  const styles = sonnerStyles(h.reads.theme);
  const { toast } = entry;
  const styled = !toast.jsx;
  const look = lookOf(styles, scene, entry);
  const card = h.view
    .key(`card-${toast.id}`)
    .prop('accessibilityLiveRegion', 'polite')
    .style({
      ...(styled ? styles.toast.view : {}),
      ...look.view,
      width: '100%',
      ...(frame.height === undefined ? {} : { height: frame.height }),
    })
    .on('layout', ({ layout }) =>
      SonnerState.SonnerMessage.Measured({
        id: toast.id,
        height: layout.height,
        initial: !entry.mounted,
      }),
    );
  const fallbackLabel = scene.model.expanded ? 'Collapse notifications' : 'Expand notifications';
  const label =
    typeof toast.title === 'string' && toast.title.length > 0 ? toast.title : fallbackLabel;
  const pressed = Pressable(h, {
    element: card,
    onPress: SonnerState.SonnerMessage.Expanded({ expanded: !scene.model.expanded }),
    onPressIn: SonnerState.SonnerMessage.Interacting({ interacting: true }),
    onPressOut: SonnerState.SonnerMessage.Interacting({ interacting: false }),
    props: { disabled: !frame.interactive },
  })
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label);
  const base = styled ? pressed : card;
  return toast.dismissible === false
    ? base
    : Pan(h, { element: base, ...swipeHandlers(scene, entry) });
}

/** One toast: its card, icon, text and buttons, and where the stack puts it. */
export function nativeSonnerToast(h: Host, scene: SonnerScene, entry: SonnerEntry, index: number) {
  const styles = sonnerStyles(h.reads.theme);
  const { toast } = entry;
  const top = scene.position.startsWith('top');
  const styled = !toast.jsx;
  const frame = toastFrame(scene, entry, index);
  const height =
    scene.model.heights.find(({ toastId }) => toastId === toast.id)?.height || ESTIMATE;
  const content = h.view
    .style({
      opacity: frame.contentHidden && styled ? 0 : 1,
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: styles.toast.view.gap,
    })
    .children(
      styled && iconBlock(h, entry, scene, styles),
      textBlock(h, entry, styles, lookOf(styles, scene, entry).color),
      styled && cancelBlock(h, entry, styles, toast.dismissible !== false),
      styled && actionBlock(h, entry, styles),
    );
  return h.view
    .key(`toast-${toast.id}`)
    .prop('pointerEvents', frame.interactive ? 'box-none' : 'none')
    .style({
      position: 'absolute',
      width: '100%',
      maxWidth: SonnerGeometry.sonner.width,
      [top ? 'top' : 'bottom']: 0,
      zIndex: scene.length - index,
    })
    .pipe(
      Animation.style(
        { opacity: frame.opacity, transform: transformOf(frame, entry, top, height) },
        transitionOf(frame, h.reads.theme.reducedMotion),
      ),
    )
    .children(
      cardView(h, scene, entry, frame).children(closeBlock(h, entry, scene, styles), content),
    );
}
