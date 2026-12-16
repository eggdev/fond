/** DOM helpers of the navigation menu's behaviors: Radix's focus scope and presence, written over the page. */

/** The elements of `container` that take Tab, in document order. */
export function tabbables(container: Element): ReadonlyArray<HTMLElement> {
  const nodes: HTMLElement[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (!(node instanceof HTMLElement)) {
        return NodeFilter.FILTER_SKIP;
      }
      const hiddenInput = node instanceof HTMLInputElement && node.type === 'hidden';
      const disabled = 'disabled' in node && node.disabled === true;
      if (disabled || node.hidden || hiddenInput) {
        return NodeFilter.FILTER_SKIP;
      }
      return node.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) {
    if (walker.currentNode instanceof HTMLElement) {
      nodes.push(walker.currentNode);
    }
  }
  return nodes;
}

/** Focuses the first candidate that takes focus; true when one has it afterwards. */
export function focusFirst(candidates: ReadonlyArray<HTMLElement>): boolean {
  const previous = document.activeElement;
  return candidates.some((candidate) => {
    if (candidate === previous) {
      return true;
    }
    candidate.focus();
    return document.activeElement !== previous;
  });
}

export function closest(target: EventTarget | null, selector: string): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(selector) : null;
}

/**
 * Presence: after `present` turns false, `done` runs once the CSS animations
 * on the node have finished (at once when it has none).
 */
export function afterExit(node: HTMLElement, done: () => void): void {
  let retried = false;
  const check = () => {
    const animations = node
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation);
    if (animations.length === 0) {
      if (!retried) {
        retried = true;
        requestAnimationFrame(check);
        return;
      }
      done();
      return;
    }
    // Radix's Presence waits for the `animationend` event of the node.
    let pending = animations.length;
    const onEnd = (event: AnimationEvent) => {
      if (event.target !== node) {
        return;
      }
      pending -= 1;
      if (pending > 0) {
        return;
      }
      node.removeEventListener('animationend', onEnd);
      node.removeEventListener('animationcancel', onEnd);
      done();
    };
    node.addEventListener('animationend', onEnd);
    node.addEventListener('animationcancel', onEnd);
  };
  queueMicrotask(check);
}

/** Radix's `removeFromTabOrder`: the attribute values it writes, `""` included. */
export function removeFromTabOrder(candidates: ReadonlyArray<HTMLElement>): () => void {
  for (const candidate of candidates) {
    candidate.dataset['tabindex'] = candidate.getAttribute('tabindex') || '';
    candidate.setAttribute('tabindex', '-1');
  }
  return () => {
    for (const candidate of candidates) {
      candidate.setAttribute('tabindex', candidate.dataset['tabindex'] ?? '');
    }
  };
}
