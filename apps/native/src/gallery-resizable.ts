import * as Native from '@effect/ui-native/Native';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import { resizablePanelGroup } from '@repo/design-system/ui/native/resizable';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ResizableCommand } from '@repo/design-system/ui/resizable-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const action = Schema.Literals(['collapse', 'expand', 'resize']);
const Message = UiSchema.TaggedEnum({
  Laid: { layout: Schema.Array(Schema.Number) },
  Collapsed: {},
  Expanded: {},
  Resized: { size: Schema.Number },
  Dragging: { dragging: Schema.Boolean },
  Do: { what: action },
  Read: {},
  ToggleShow: {},
  ToggleMiddle: {},
});
const framed = (h: ThemedH<unknown>) =>
  ({
    borderWidth: 1,
    borderColor: h.reads.theme.line,
    borderRadius: 8,
    overflow: 'hidden',
  }) as const;

const Demo = Native.component({
  name: 'ResizableGalleryNative',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    show: Schema.Boolean,
    middle: Schema.Boolean,
    layout: Schema.Array(Schema.Number),
    state: Schema.String,
    lastResize: Schema.String,
    size: Schema.String,
    dragging: Schema.String,
    seq: Schema.Number,
    action,
  }),
  message: Message,
}).make({
  init: () => ({
    show: true,
    middle: false,
    layout: [],
    state: '-',
    lastResize: '-',
    size: '-',
    dragging: 'no',
    seq: 0,
    action: 'resize' as const,
  }),
  update: {
    Laid: ($, { layout }) => $.evolve({ layout }),
    Collapsed: ($) => $.evolve({ state: 'collapsed' }),
    Expanded: ($) => $.evolve({ state: 'expanded' }),
    Resized: ($, { size }) => $.evolve({ lastResize: size.toFixed(1) }),
    Dragging: ($, { dragging }) => $.evolve({ dragging: dragging ? 'yes' : 'no' }),
    Do: ($, { what }) => $.evolve({ seq: $.model.seq + 1, action: what }),
    Read: ($) => $.evolve({ size: String($.model.layout[0]?.toFixed(1)) }),
    ToggleShow: ($) => $.evolve({ show: !$.model.show }),
    ToggleMiddle: ($) => $.evolve({ middle: !$.model.middle }),
  },
  view: (h, model) => {
    const { theme } = h.reads;
    const box = framed(h);
    const center = { flex: 1, alignItems: 'center', justifyContent: 'center' } as const;
    const label = (text: string) =>
      h.view
        .style({ ...center, padding: 24 })
        .children(
          h.text
            .style({ color: theme.fg, fontSize: 16, lineHeight: 24, fontWeight: '600' })
            .children(text),
        );
    const small = (text: string) =>
      h.view
        .style(center)
        .children(h.text.style({ color: theme.fg, fontSize: 14, lineHeight: 20 }).children(text));
    const note = (text: string) =>
      h.text.style({ color: theme.fgMuted, fontSize: 14, lineHeight: 20 }).children(text);
    const button = (text: string, onPress: typeof Message.Type) =>
      uiButton(h, { variant: 'outline', size: 'sm', label: text, onPress });
    const command: ResizableCommand | undefined =
      model.seq === 0
        ? undefined
        : {
            seq: model.seq,
            panel: 'side',
            action: model.action,
            size: model.action === 'resize' ? 40 : undefined,
          };
    // Touch rows are taller than the web's text rows, so each strip is 48 points high.
    const strip = { ...box, height: 48 };
    return h.view.style({ gap: 32 }).children(
      h.view.style({ ...box, height: 200 }).children(
        resizablePanelGroup<typeof Message.Type, Component.Shared<'NativeThemeProvider'>>(h, {
          key: 'main',
          direction: 'horizontal',
          view: (g) => [
            g.panel({ defaultSize: 50 }).children(label('One')),
            g.handle({ withHandle: true, label: 'Resize One' }),
            g.panel({ defaultSize: 50 }).children(
              resizablePanelGroup(h, {
                key: 'nested',
                direction: 'vertical',
                view: (n) => [
                  n.panel({ defaultSize: 25 }).children(label('Two')),
                  n.handle({ label: 'Resize Two' }),
                  n.panel({ defaultSize: 75 }).children(label('Three')),
                ],
              }),
            ),
          ],
        }),
      ),
      h.view.style(strip).children(
        resizablePanelGroup(h, {
          key: 'split',
          direction: 'horizontal',
          view: (g) => [
            g.panel({ defaultSize: 30, minSize: 20 }).children(small('Sidebar')),
            g.handle({ label: 'Resize Sidebar' }),
            g.panel({ defaultSize: 70 }).children(small('Content')),
          ],
        }),
      ),
      h.view.style({ gap: 8 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
          .children(
            button('Collapse sidebar', Message.Do({ what: 'collapse' })),
            button('Expand sidebar', Message.Do({ what: 'expand' })),
            button('Resize to 40', Message.Do({ what: 'resize' })),
            button('Read size', Message.Read()),
            button(model.show ? 'Hide group' : 'Show group', Message.ToggleShow()),
          ),
        h.view.style(strip).children(
          model.show
            ? resizablePanelGroup(h, {
                key: 'persist',
                direction: 'horizontal',
                autoSaveId: 'demo-persist',
                onLayout: (layout) => Message.Laid({ layout: [...layout] }),
                command,
                view: (g) => [
                  g
                    .panel({
                      id: 'side',
                      order: 1,
                      defaultSize: 30,
                      minSize: 15,
                      collapsible: true,
                      collapsedSize: 4,
                      onCollapse: () => Message.Collapsed(),
                      onExpand: () => Message.Expanded(),
                      onResize: (size) => Message.Resized({ size }),
                    })
                    .children(small('Sidebar')),
                  g.handle({
                    id: 'side-handle',
                    label: 'Resize Sidebar',
                    withHandle: true,
                    onDragging: (dragging) => Message.Dragging({ dragging }),
                  }),
                  g.panel({ id: 'main', order: 2, defaultSize: 70 }).children(small('Content')),
                ],
              })
            : h.view
                .style(center)
                .children(
                  h.text
                    .style({ color: theme.fgMuted, fontSize: 14, lineHeight: 20 })
                    .children('Group hidden'),
                ),
        ),
        note(`Layout: ${model.layout.map((value) => value.toFixed(1)).join(', ') || '-'}`),
        note(
          `Sidebar: ${model.state}, last resize ${model.lastResize}, dragging ${model.dragging}`,
        ),
        note(`Size: ${model.size}`),
      ),
      h.view.style({ gap: 8, alignItems: 'flex-start' }).children(
        button(model.middle ? 'Hide middle' : 'Show middle', Message.ToggleMiddle()),
        h.view.style({ ...strip, alignSelf: 'stretch' }).children(
          resizablePanelGroup(h, {
            key: 'dynamic',
            direction: 'horizontal',
            autoSaveId: 'demo-dynamic',
            view: (g) => [
              g.panel({ id: 'd-left', order: 1, defaultSize: 40 }).children(small('Left')),
              ...(model.middle
                ? [
                    g.handle({ id: 'd-h1', label: 'Resize Left' }),
                    g
                      .panel({ id: 'd-mid', order: 2, defaultSize: 20, minSize: 10 })
                      .children(small('Middle')),
                  ]
                : []),
              g.handle({ id: 'd-h2', label: model.middle ? 'Resize Middle' : 'Resize Left' }),
              g.panel({ id: 'd-right', order: 3 }).children(small('Right')),
            ],
          }),
        ),
      ),
    );
  },
});

export function galleryResizable<M>(h: ThemedH<M>) {
  return { resizable: () => Demo(h, { key: 'gallery-resizable' }) };
}
