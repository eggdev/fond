import * as Native from '@effect/ui-native/Native';
import * as UiGallery from '@repo/application/ui/gallery';
import { AppRoute } from '@repo/application/ui/routes';
import { aspectRatio } from '@repo/design-system/ui/native/aspect-ratio';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import { separator } from '@repo/design-system/ui/native/separator';
import * as NativeSidebar from '@repo/design-system/ui/native/sidebar';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Match, Schema } from 'effect';
import { Command, Component, Router, UiSchema } from 'effect/ui';

import { gallerySamples } from '@/src/gallery-samples';

export class OpenGallery extends Command.Service<OpenGallery>()('gallery/Open', {
  args: { name: Schema.optional(Schema.String) },
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ name }) =>
            router.push(
              name === undefined ? AppRoute.Gallery() : AppRoute.GalleryDemo({ params: { name } }),
            ),
      ),
    ),
  );
}

const Message = UiSchema.TaggedEnum({
  Open: { name: Schema.String },
  Pressed: {},
  Changed: { value: Schema.Boolean },
});

export const Gallery = Native.component({
  name: 'ComponentGallery',
  props: Schema.Struct({ name: Schema.optional(Schema.String) }),
  model: Schema.Struct({ count: Schema.Number, pressed: Schema.Boolean }),
  reads: Theme.nativeThemeReads,
  message: Message,
})
  .make({
    init: () => ({ count: 0, pressed: false }),
    update: {
      Changed: ($, { value }) => $.evolve({ pressed: value }),
      Pressed: ($) => $.evolve({ count: $.model.count + 1 }),
      Open: ($, { name }) => $.run(OpenGallery.make({ name })),
    },
    view: (h, { count, pressed }) => {
      const samples = gallerySamples(h, Message.Pressed(), pressed, (value) =>
        Message.Changed({ value }),
      );
      const frame = (ratio: number, label: string) =>
        aspectRatio(h, { ratio })
          .style({
            backgroundColor: h.reads.theme.press,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(text(h).children(label));
      const sample = () =>
        Match.value(h.props.name).pipe(
          Match.when('aspect-ratio', () =>
            h.view.style({ gap: 24 }).children(frame(16 / 9, '16:9'), frame(1, '1:1')),
          ),
          Match.when('button-link', () =>
            h.view.children(
              button(h, {
                label: 'link sm',
                small: true,
                variant: 'link',
                onPress: Message.Pressed(),
              }),
              count > 0 && text(h).children(String(count)),
            ),
          ),
          Match.when('sidebar-group-label', () =>
            NativeSidebar.sidebarGroupLabel(h).children('Workspace'),
          ),
          Match.when('separator', () =>
            h.view
              .style({ gap: 16 })
              .children(
                text(h).children('Effect UI'),
                separator(h),
                h.view
                  .style({ flexDirection: 'row', height: 20, alignItems: 'center', gap: 16 })
                  .children(
                    text(h).children('Blog'),
                    separator(h, { orientation: 'vertical' }).key('v1'),
                    text(h).children('Docs'),
                    separator(h, { orientation: 'vertical' }).key('v2'),
                    text(h).children('Source'),
                  ),
                separator(h, { decorative: false }),
              ),
          ),
          Match.when(undefined, () =>
            h.view.children(
              heading(h).children('Design system gallery'),
              ...UiGallery.galleryNames.map((name) =>
                button(h, { label: name, onPress: Message.Open({ name }) }).key(name),
              ),
            ),
          ),
          Match.orElse((name) =>
            UiGallery.hasGallerySample(samples, name)
              ? samples[name]()
              : text(h).children('Demo not found'),
          ),
        );
      return screen(h).children(h.scroll.children(sample()));
    },
  })
  .pipe(Component.provide(OpenGallery.layer));
