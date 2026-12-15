import { behaviorOf } from '@repo/design-system/ui/web/internal/navigation-behavior';
import * as NavigationDom from '@repo/design-system/ui/web/internal/navigation-dom';
import * as NavigationMenuModel from '@repo/design-system/ui/web/internal/navigation-menu-model';
import type { NavigationMessage } from '@repo/design-system/ui/web/internal/navigation-menu-model';
import { Schema } from 'effect';

/**
 * The part of a panel's, the viewport's and the indicator's life that is
 * presence: each reports once its exit animation is over.
 */
function presence(
  node: HTMLElement,
  start: boolean,
  exited: () => void,
): (present: boolean) => void {
  let present = start;
  let generation = 0;
  return (next) => {
    if (present && !next) {
      present = false;
      generation += 1;
      const id = generation;
      NavigationDom.afterExit(node, () => {
        if (id === generation && !present) {
          exited();
        }
      });
    } else if (!present && next) {
      present = true;
      generation += 1;
    }
  };
}

/**
 * The viewport: sizes itself from the open content (`Sized`, after a frame, as
 * Radix's resize observer does) and reports `ViewportExited` once its own exit
 * animation is over.
 */
export const navigationViewport = behaviorOf<NavigationMessage>()(
  'DesignSystemNavigationViewport',
  { present: Schema.Boolean, active: Schema.String },
  ({ args, node, send }) => {
    let observed: HTMLElement | null = null;
    let observer: ResizeObserver | undefined;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (observed !== null) {
          send(
            NavigationMenuModel.navigationMessage.Sized({
              width: observed.offsetWidth,
              height: observed.offsetHeight,
            }),
          );
        }
      });
    };
    const observe = (active: string, retry = true) => {
      const element = node.querySelector<HTMLElement>(`[data-nm-content="${CSS.escape(active)}"]`);
      if (element === null) {
        if (retry) {
          requestAnimationFrame(() => observe(active, false));
        }
        return;
      }
      if (element === observed) {
        return;
      }
      observer?.disconnect();
      observed = element;
      observer = new ResizeObserver(measure);
      observer.observe(element);
    };
    observe(args.active);
    const track = presence(node, args.present, () =>
      send(NavigationMenuModel.navigationMessage.ViewportExited()),
    );
    const cleanup = () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
    cleanup.update = (next: typeof args) => {
      observe(next.active);
      track(next.present);
    };
    return cleanup;
  },
  { restart: 'update' },
);

/** A panel: reports `ContentExited` once its exit animation is over. */
export const navigationContent = behaviorOf<NavigationMessage>()(
  'DesignSystemNavigationContent',
  { present: Schema.Boolean, id: Schema.String },
  ({ args, node, send }) => {
    let { id } = args;
    const track = presence(node, args.present, () =>
      send(NavigationMenuModel.navigationMessage.ContentExited({ value: id })),
    );
    const cleanup = () => track(args.present);
    cleanup.update = (next: typeof args) => {
      const { id: nextId, present } = next;
      id = nextId;
      track(present);
    };
    return cleanup;
  },
  { restart: 'update' },
);

/**
 * The indicator: placed under the trigger of the open item (its size and
 * `translate`), kept in step by resize observers; reports `IndicatorExited`
 * after its exit animation.
 */
export const navigationIndicator = behaviorOf<NavigationMessage>()(
  'DesignSystemNavigationIndicator',
  { present: Schema.Boolean, value: Schema.String, vertical: Schema.Boolean },
  ({ args, node, send }) => {
    let { value, vertical } = args;
    let trigger: HTMLElement | null = null;
    const track = node.parentElement;
    const root = node.closest<HTMLElement>('[data-nm-menu]');
    const place = () => {
      if (trigger === null) {
        return;
      }
      if (vertical) {
        node.style.top = '0px';
        node.style.height = `${trigger.offsetHeight}px`;
        node.style.transform = `translateY(${trigger.offsetTop}px)`;
        return;
      }
      node.style.left = '0px';
      node.style.width = `${trigger.offsetWidth}px`;
      node.style.transform = `translateX(${trigger.offsetLeft}px)`;
    };
    const observer = new ResizeObserver(place);
    const watch = () => {
      const found =
        [
          ...(root?.querySelectorAll<HTMLElement>(`[data-nm-trigger="${CSS.escape(value)}"]`) ??
            []),
        ].find((element) => element.closest('[data-nm-menu]') === root) ?? null;
      if (found !== null && found !== trigger) {
        if (trigger !== null) {
          observer.unobserve(trigger);
        }
        trigger = found;
        observer.observe(trigger);
      }
      place();
    };
    if (track !== null) {
      observer.observe(track);
    }
    watch();
    const exit = presence(node, args.present, () =>
      send(NavigationMenuModel.navigationMessage.IndicatorExited()),
    );
    const cleanup = () => observer.disconnect();
    cleanup.update = (next: typeof args) => {
      ({ value, vertical } = next);
      if (value !== '') {
        watch();
      }
      exit(next.present);
    };
    return cleanup;
  },
  { restart: 'update' },
);
