import type { Html } from 'effect/ui/html';

/** A primary click with no modifier key: the click that follows a link in place. */
export const isPlainClick = ({ button, ctrl, meta, shift, alt }: Html.PointerPayload) =>
  button === 0 && !ctrl && !meta && !shift && !alt;
