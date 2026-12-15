import type { ScrollFadeItem } from '@repo/design-system/ui/scroll-fade-list-options';
import { color, space } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { githubStars } from '@repo/design-system/ui/web/github-stars';
import { holoSticker } from '@repo/design-system/ui/web/holo-sticker';
import { scrollFadeList } from '@repo/design-system/ui/web/scroll-fade-list';
import { slideToUnlock } from '@repo/design-system/ui/web/slide-to-unlock';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  card: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
    width: 'calc(var(--spacing) * 86)',
    maxWidth: '100%',
    paddingInline: space[4],
    paddingBlock: space[6],
    backgroundColor: color.bg,
    color: color.fg,
  },
});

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

const Gate = UiSchema.TaggedEnum({ Opened: {}, Relocked: {} });
// The control is controlled here, so a button outside it can lock it again.
const SlideDemo = Html.component({
  name: 'GalleryMicroCraftSlide',
  model: Schema.Struct({ locked: Schema.Boolean }),
  message: Gate,
}).make({
  init: () => ({ locked: true }),
  update: {
    Opened: ($) => $.evolve({ locked: false }),
    Relocked: ($) => $.evolve({ locked: true }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.card).className).children(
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

export function galleryMicroCraft<M>(h: Html.H<M>) {
  const card = () => h.div.class(stylex.props(layout.card).className);
  return {
    // A sample count: the gallery never calls the GitHub API.
    'github-stars': () =>
      card().children(
        githubStars(h, { key: 'gallery-github-stars', repo: 'acme/design-system', count: 82_400 }),
      ),
    'holo-sticker': () =>
      card().children(
        holoSticker(h, {
          key: 'gallery-holo-sticker',
          label: 'Company mark as a holographic foil sticker',
        }),
      ),
    'scroll-fade-list': () =>
      card().children(
        scrollFadeList(h, {
          key: 'gallery-scroll-fade-list',
          items: countries,
          label: 'Countries',
        }),
      ),
    'slide-to-unlock': () => SlideDemo(h, { key: 'gallery-slide-demo' }),
  };
}
