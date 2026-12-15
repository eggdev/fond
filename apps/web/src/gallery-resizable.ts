import type { ResizableCommand } from '@repo/design-system/ui/resizable-options';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import { resizablePanelGroup } from '@repo/design-system/ui/web/resizable';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { demo } from '@/src/gallery-resizable-styles';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | undefined>) =>
  stylex.props(...styles).className;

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

const Demo = Html.component({
  name: 'ResizableGallery',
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
    // The sidebar's size as the group last decided it, which `onLayout` reported.
    Read: ($) => $.evolve({ size: String($.model.layout[0]?.toFixed(1)) }),
    ToggleShow: ($) => $.evolve({ show: !$.model.show }),
    ToggleMiddle: ($) => $.evolve({ middle: !$.model.middle }),
  },
  view: (h, model) => {
    const label = (text: string) =>
      h.div.class(css(demo.label)).children(h.span.class(css(demo.strong)).children(text));
    const small = (text: string) => h.div.class(css(demo.small)).children(text);
    const button = (text: string, onPress: typeof Message.Type, fit = false) =>
      uiButton(h, {
        variant: 'outline',
        size: 'sm',
        label: text,
        onPress,
        className: fit ? css(demo.fit) : undefined,
      });
    // The demo's buttons move the sidebar through the group's command, in place of a panel ref.
    const command: ResizableCommand | undefined =
      model.seq === 0
        ? undefined
        : {
            seq: model.seq,
            panel: 'side',
            action: model.action,
            size: model.action === 'resize' ? 40 : undefined,
          };
    return h.div.class(css(demo.stack)).children(
      resizablePanelGroup(h, {
        key: 'main',
        direction: 'horizontal',
        className: css(demo.tall, demo.framed),
        view: (g) => [
          g.panel({ defaultSize: 50 }).children(label('One')),
          g.handle({ withHandle: true }),
          g.panel({ defaultSize: 50 }).children(
            resizablePanelGroup(h, {
              key: 'nested',
              direction: 'vertical',
              view: (n) => [
                n.panel({ defaultSize: 25 }).children(label('Two')),
                n.handle(),
                n.panel({ defaultSize: 75 }).children(label('Three')),
              ],
            }),
          ),
        ],
      }),
      resizablePanelGroup(h, {
        key: 'split',
        direction: 'horizontal',
        className: css(demo.short, demo.framed),
        view: (g) => [
          g.panel({ defaultSize: 30, minSize: 20 }).children(small('Sidebar')),
          g.handle(),
          g.panel({ defaultSize: 70 }).children(small('Content')),
        ],
      }),
      // autoSaveId, the callbacks and the commands.
      h.div.class(css(demo.column)).children(
        h.div
          .class(css(demo.actions))
          .children(
            button('Collapse sidebar', Message.Do({ what: 'collapse' })),
            button('Expand sidebar', Message.Do({ what: 'expand' })),
            button('Resize to 40', Message.Do({ what: 'resize' })),
            button('Read size', Message.Read()),
            button(model.show ? 'Hide group' : 'Show group', Message.ToggleShow()),
          ),
        model.show
          ? resizablePanelGroup(h, {
              key: 'persist',
              direction: 'horizontal',
              autoSaveId: 'demo-persist',
              onLayout: (layout) => Message.Laid({ layout: [...layout] }),
              command,
              className: css(demo.short, demo.framed),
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
                  withHandle: true,
                  onDragging: (dragging) => Message.Dragging({ dragging }),
                }),
                g.panel({ id: 'main', order: 2, defaultSize: 70 }).children(small('Content')),
              ],
            })
          : h.div
              .class(css(demo.small, demo.short, demo.framed, demo.muted))
              .children('Group hidden'),
        h.p
          .class(css(demo.note))
          .children(`Layout: ${model.layout.map((value) => value.toFixed(1)).join(', ') || '-'}`),
        h.p
          .class(css(demo.note))
          .children(
            `Sidebar: ${model.state}, last resize ${model.lastResize}, dragging ${model.dragging}`,
          ),
        h.p.class(css(demo.note)).children(`Size: ${model.size}`),
      ),
      // `order`: a panel that comes and goes, with a layout saved for each set of panels, and `tagName`.
      h.div.class(css(demo.column)).children(
        button(model.middle ? 'Hide middle' : 'Show middle', Message.ToggleMiddle(), true),
        resizablePanelGroup(h, {
          key: 'dynamic',
          direction: 'horizontal',
          autoSaveId: 'demo-dynamic',
          tagName: 'section',
          className: css(demo.short, demo.framed),
          view: (g) => [
            g
              .panel({ id: 'd-left', order: 1, defaultSize: 40, tagName: 'section' })
              .children(small('Left')),
            ...(model.middle
              ? [
                  g.handle({ id: 'd-h1' }),
                  g
                    .panel({ id: 'd-mid', order: 2, defaultSize: 20, minSize: 10 })
                    .children(small('Middle')),
                ]
              : []),
            g.handle({ id: 'd-h2' }),
            g.panel({ id: 'd-right', order: 3 }).children(small('Right')),
          ],
        }),
      ),
    );
  },
});

export function galleryResizable<M>(h: Html.H<M>) {
  return { resizable: () => Demo(h, { key: 'gallery-resizable' }) };
}
