import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { scrambleText } from '@repo/design-system/ui/native/scramble-text';
import { shimmeringText } from '@repo/design-system/ui/native/shimmering-text';
import { textFlip } from '@repo/design-system/ui/native/text-flip';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as ScrambleTextState from '@repo/design-system/ui/scramble-text-state';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ Regenerated: {} });

/** The invite code the scramble demo starts on, as the Linear showcase has it. */
export const initialCode = '7K4F2Q9M-X8NV';

const cardStyle = (theme: { readonly surface: string }) =>
  ({
    width: 344,
    maxWidth: '100%',
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.surface,
  }) as const;

const ScrambleDemo = Native.component({
  name: 'ScrambleTextDemo',
  model: Schema.Struct({ code: Schema.String }),
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ code: initialCode }),
  update: { Regenerated: ($) => $.evolve({ code: ScrambleTextState.randomCode() }) },
  view: (h, model) =>
    h.view.style(cardStyle(h.reads.theme)).children(
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center' })
            .children(
              h.text.style({ color: h.reads.theme.fgMuted }).children('invite/'),
              scrambleText(h, { key: 'code', text: model.code }),
            ),
          button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Regenerate',
            onPress: Message.Regenerated(),
          }),
        ),
    ),
});

export function galleryTextEffects<M>(h: ThemedH<M>) {
  return {
    'scramble-text': () => ScrambleDemo(h, {}),
    'shimmering-text': () =>
      h.view
        .style(cardStyle(h.reads.theme))
        .children(shimmeringText(h, { key: 'shimmer', text: 'Shimmering Text' })),
    'text-flip': () =>
      h.view.style(cardStyle(h.reads.theme)).children(
        textFlip(h, {
          key: 'flip',
          prefix: 'I am a',
          words: ['Designer', 'Creator', 'Builder', 'Developer'],
        }),
      ),
  };
}
