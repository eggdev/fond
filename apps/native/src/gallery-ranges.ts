import * as Native from '@effect/ui-native/Native';
import * as GalleryRanges from '@repo/application/ui/gallery-ranges';
import { button } from '@repo/design-system/ui/native/button';
import { sliderDetents } from '@repo/design-system/ui/native/ix-slider-detents';
import { progress } from '@repo/design-system/ui/native/progress';
import { rating } from '@repo/design-system/ui/native/rating';
import { slider } from '@repo/design-system/ui/native/slider';
import { range } from '@repo/design-system/ui/native/styles/range';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

// The web demo draws one thumb per slider, as the source does. A touch range slider needs a
// thumb for every value, so native draws them all.
const allThumbs = <O extends { readonly defaultValue?: ReadonlyArray<number> }>(o: O) => ({
  ...o,
  thumbs: o.defaultValue?.length ?? 1,
});
const Demo = Native.component({
  ...GalleryRanges.rangeGallerySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryRanges.rangeGalleryState,
  view: (h, m) => {
    const styles = range(h.reads.theme);
    const root = h.view.style({
      ...styles.demo.view,
      ...(h.props.name !== 'slider' && styles.wide.view),
      ...(h.props.name === 'progress' && styles.compact.view),
      ...(h.props.name === 'rating' && styles.ratingDemo.view),
    });
    const row = h.view.style(styles.row.view);
    const column = h.view.style(styles.column.view);
    const vertical = h.view.style({ ...styles.row.view, ...styles.verticalDemo.view });
    const form = h.view;
    const summary = (text: string) => h.text.style(styles.summary.text).children(text);
    const views = {
      rating: () => root.children(GalleryRanges.ratingSamples(m).map((o) => rating(h, o))),
      'ix-slider-detents': () =>
        root.children(GalleryRanges.detentSamples(m).map((o) => sliderDetents(h, o))),
      progress: () =>
        root.children(
          progress(h, { value: m.progress, label: 'Progress' }),
          progress(h, { label: 'Indeterminate progress' }),
          row.children(
            button(h, {
              label: 'Advance',
              size: 'sm',
              variant: 'outline',
              onPress: GalleryRanges.RangeDemoMessage.Advance(),
            }),
            button(h, {
              label: 'Reset',
              size: 'sm',
              variant: 'ghost',
              onPress: GalleryRanges.RangeDemoMessage.Reset(),
            }),
          ),
        ),
      slider: () => {
        const samples = GalleryRanges.rangeSamples(m);
        return root.children(
          ...samples.before.map((o) => slider(h, o)),
          column.children(slider(h, samples.controlled), summary(`Value: ${m.values[0]}`)),
          column.children(
            slider(h, { ...samples.multiple, thumbs: samples.multiple.value.length }),
            summary(`Range: ${m.range.join(', ')} (committed ${m.committed})`),
          ),
          ...samples.after.map((o) => slider(h, allThumbs(o))),
          vertical.children(samples.vertical.map((o) => slider(h, o))),
          form.children(slider(h, allThumbs(samples.form))),
        );
      },
    };
    return views[h.props.name]();
  },
});
export function galleryRanges<M>(h: ThemedH<M>) {
  return {
    slider: () => Demo(h, { key: 'gallery-slider', props: { name: 'slider' } }),
    'ix-slider-detents': () =>
      Demo(h, { key: 'gallery-detents', props: { name: 'ix-slider-detents' } }),
    rating: () => Demo(h, { key: 'gallery-rating', props: { name: 'rating' } }),
    progress: () => Demo(h, { key: 'gallery-progress', props: { name: 'progress' } }),
  };
}
