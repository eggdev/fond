import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const SCROLL_FADE_HEIGHT = 76;
export const SCROLL_FADE_VIEW = 256;

export const scrollFadeListMessage = UiSchema.TaggedEnum({
  /** The list scrolled to `top`. `content` and `view` are the heights the scroll reports. */
  Scrolled: { top: Schema.Number, content: Schema.Number, view: Schema.Number },
  /** The scrolling area or its content changed size. */
  Resized: { content: Schema.Number, view: Schema.Number },
});

export const scrollFadeListSpec = {
  name: 'ScrollFadeList',
  props: Schema.Struct({ fadeHeight: Schema.Number }),
  model: Schema.Struct({ top: Schema.Number, content: Schema.Number, view: Schema.Number }),
  message: scrollFadeListMessage,
} as const;

export type ScrollFadeListProps = typeof scrollFadeListSpec.props.Type;
export type ScrollFadeListModel = typeof scrollFadeListSpec.model.Type;

export const scrollFadeListInit = (): ScrollFadeListModel => ({ top: 0, content: 0, view: 0 });

/**
 * The height of each fade. A fade grows with the distance still to scroll
 * that way, up to `fadeHeight`, so it is gone at the start and at the end.
 * Before the first measure the list is taken to run on below, as a list
 * that needs this control does.
 */
export function scrollFades(model: ScrollFadeListModel, fadeHeight: number) {
  const fade = Math.max(0, fadeHeight);
  const top = Math.max(0, model.top);
  if (model.view <= 0 || model.content <= 0) {
    return { top: Math.round(Math.min(top, fade)), bottom: fade };
  }
  const max = Math.max(0, model.content - model.view);
  return {
    top: Math.round(Math.min(top, fade)),
    bottom: Math.round(Math.min(Math.max(0, max - top), fade)),
  };
}

export function deriveScrollFadeList(props: ScrollFadeListProps, model: ScrollFadeListModel) {
  const fades = scrollFades(model, props.fadeHeight);
  return { ...fades, atTop: fades.top === 0, atEnd: fades.bottom === 0 };
}
