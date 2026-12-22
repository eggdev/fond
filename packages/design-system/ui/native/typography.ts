import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { typography } from '@repo/design-system/ui/native/styles/typography';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { MetricOptions, SurfacePartOptions } from '@repo/design-system/ui/options';

/** Tabular figures keep adjacent content still as a timer or count changes. */
export function metric<M>(h: ThemedH<M>, options: MetricOptions = {}) {
  const styles = typography(h.reads.theme);
  const { spacing } = NativeTokens.nativeMetrics;
  const sizes = {
    hero: { ...styles.h1.text, fontSize: spacing * 13, lineHeight: spacing * 15 },
    display: styles.h1.text,
    body: styles.large.text,
    muted: styles.muted.text,
  };
  return h.text.style({ ...sizes[options.size ?? 'display'], fontVariant: ['tabular-nums'] });
}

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
