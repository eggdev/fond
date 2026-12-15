import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { githubStars } from '@repo/design-system/ui/native/github-stars';
import { holoSticker } from '@repo/design-system/ui/native/holo-sticker';
import { scrollFadeList } from '@repo/design-system/ui/native/scroll-fade-list';
import { slideToUnlock } from '@repo/design-system/ui/native/slide-to-unlock';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScrollFadeItem } from '@repo/design-system/ui/scroll-fade-list-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const countries: ReadonlyArray<ScrollFadeItem> = [
  { id: 'za', badge: 'ZA', label: 'South Africa' },
  { id: 'ca', badge: 'CA', label: 'Canada' },
  { id: 'br', badge: 'BR', label: 'Brazil' },
  { id: 'jp', badge: 'JP', label: 'Japan' },
  { id: 'de', badge: 'DE', label: 'Germany' },
  { id: 'py', badge: 'PY', label: 'Paraguay' },
  { id: 'nl', badge: 'NL', label: 'Netherlands' },
  { id: 'ma', badge: 'MA', label: 'Morocco' },
  { id: 'ci', badge: 'CI', label: 'Ivory Coast' },
  { id: 'no', badge: 'NO', label: 'Norway' },
];

function card<M>(h: ThemedH<M>) {
  return h.view.style({
    width: 344,
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
    gap: 12,
    backgroundColor: h.reads.theme.bg,
  });
}

const Gate = UiSchema.TaggedEnum({ Opened: {}, Relocked: {} });
// The control is controlled here, so a button outside it can lock it again.
const SlideDemo = Native.component({
  name: 'GalleryMicroCraftSlide',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ locked: Schema.Boolean }),
  message: Gate,
}).make({
  init: () => ({ locked: true }),
  update: {
    Opened: ($) => $.evolve({ locked: false }),
    Relocked: ($) => $.evolve({ locked: true }),
  },
  view: (h, model) =>
    card(h).children(
      slideToUnlock(h, {
        key: 'gallery-slide-to-unlock',
        locked: model.locked,
        onUnlock: () => Gate.Opened(),
        onReset: () => Gate.Relocked(),
      }),
      !model.locked &&
        button(h, {
          variant: 'ghost',
          size: 'sm',
          label: 'Lock again',
          onPress: Gate.Relocked(),
        }),
    ),
});

export function galleryMicroCraft<M>(h: ThemedH<M>) {
  return {
    // A sample count: the gallery never calls the GitHub API.
    'github-stars': () =>
      card(h).children(
        githubStars(h, { key: 'gallery-github-stars', repo: 'acme/design-system', count: 82_400 }),
      ),
    'holo-sticker': () =>
      card(h).children(
        holoSticker(h, {
          key: 'gallery-holo-sticker',
          label: 'Company mark as a holographic foil sticker',
        }),
      ),
    'scroll-fade-list': () =>
      card(h).children(
        scrollFadeList(h, {
          key: 'gallery-scroll-fade-list',
          items: countries,
          label: 'Countries',
        }),
      ),
    'slide-to-unlock': () => SlideDemo(h, { key: 'gallery-slide-demo' }),
  };
}
