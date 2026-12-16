import * as GalleryRanges from '@repo/application/ui/gallery-ranges';
import { range } from '@repo/design-system/ui/styles/range';
import { button } from '@repo/design-system/ui/web/button';
import { sliderDetents } from '@repo/design-system/ui/web/ix-slider-detents';
import { progress } from '@repo/design-system/ui/web/progress';
import { rating } from '@repo/design-system/ui/web/rating';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Demo = Html.component(GalleryRanges.rangeGallerySpec).make({
  ...GalleryRanges.rangeGalleryState,
  view: (h, m) => {
    const root = h.div.class(
      stylex.props(
        range.demo,
        h.props.name !== 'slider' && range.wide,
        h.props.name === 'progress' && range.compact,
        h.props.name === 'rating' && range.ratingDemo,
      ).className,
    );
    const row = h.div.class(stylex.props(range.row).className);
    const column = h.div.class(stylex.props(range.column).className);
    const vertical = h.div.class(stylex.props(range.row, range.verticalDemo).className);
    const { form } = h;
    const summary = (text: string) =>
      h.p.class(stylex.props(range.summary).className).children(text);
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
            slider(h, samples.multiple),
            summary(`Range: ${m.range.join(', ')} (committed ${m.committed})`),
          ),
          ...samples.after.map((o) => slider(h, o)),
          vertical.children(samples.vertical.map((o) => slider(h, o))),
          form.children(slider(h, samples.form)),
        );
      },
    };
    return views[h.props.name]();
  },
});
export function galleryRanges<M>(h: Html.H<M>) {
  return {
    slider: () => Demo(h, { key: 'gallery-slider', props: { name: 'slider' } }),
    'ix-slider-detents': () =>
      Demo(h, { key: 'gallery-detents', props: { name: 'ix-slider-detents' } }),
    rating: () => Demo(h, { key: 'gallery-rating', props: { name: 'rating' } }),
    progress: () => Demo(h, { key: 'gallery-progress', props: { name: 'progress' } }),
  };
}
