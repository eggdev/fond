import { typography } from '@repo/design-system/ui/native/styles/typography';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export function h1<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).h1;
  return h.text.prop('accessibilityRole', 'header').style({ ...style.view, ...style.text });
}

export function h2<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).h2;
  return h.text.prop('accessibilityRole', 'header').style({ ...style.view, ...style.text });
}

export function h3<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).h3;
  return h.text.prop('accessibilityRole', 'header').style({ ...style.view, ...style.text });
}

export function h4<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).h4;
  return h.text.prop('accessibilityRole', 'header').style({ ...style.view, ...style.text });
}

export function p<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).p;
  return h.text.style({ ...style.view, ...style.text });
}

export function lead<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).lead;
  return h.text.style({ ...style.view, ...style.text });
}

export function large<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).large;
  return h.text.style({ ...style.view, ...style.text });
}

export function small<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).small;
  return h.text.style({ ...style.view, ...style.text });
}

export function muted<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).muted;
  return h.text.style({ ...style.view, ...style.text });
}

export function blockquote<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).blockquote;
  return h.text.style({ ...style.view, ...style.text });
}

export function code<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).code;
  return h.text.style({ ...style.view, ...style.text });
}

export function inlineCode<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = typography(h.reads.theme).inlineCode;
  return h.text.style({ ...style.view, ...style.text });
}
