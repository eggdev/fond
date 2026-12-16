import { expect, test } from 'bun:test';

import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { combobox } from '@repo/design-system/ui/web/combobox';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { heading } from '@repo/design-system/ui/web/heading';
import * as WebList from '@repo/design-system/ui/web/list';
import { menu } from '@repo/design-system/ui/web/menu';
import { screen } from '@repo/design-system/ui/web/screen';
import { select } from '@repo/design-system/ui/web/select';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { spinner } from '@repo/design-system/ui/web/spinner';
import { steps } from '@repo/design-system/ui/web/steps';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { tabs } from '@repo/design-system/ui/web/tabs';
import { text } from '@repo/design-system/ui/web/text';
import { textArea } from '@repo/design-system/ui/web/text-area';
import { textField } from '@repo/design-system/ui/web/text-field';
import { timeline } from '@repo/design-system/ui/web/timeline';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Message = UiSchema.TaggedEnum({
  SetTitle: { value: Schema.String },
  SetBody: { value: Schema.String },
  ToggleAgreed: { checked: Schema.Boolean },
  ToggleAlerts: { checked: Schema.Boolean },
  SetSelectOpen: { open: Schema.Boolean },
  SetPriority: { value: Schema.String },
  SetTab: { value: Schema.String },
  SetMenuOpen: { open: Schema.Boolean },
  PickMenu: { value: Schema.String },
  SetDialogOpen: { open: Schema.Boolean },
  ConfirmDialog: {},
});

const Showcase = Html.component({
  name: 'WebDesignSystemShowcase',
  model: Schema.Struct({
    title: Schema.String,
    body: Schema.String,
    agreed: Schema.Boolean,
    alerts: Schema.Boolean,
    selectOpen: Schema.Boolean,
    priority: Schema.NullOr(Schema.String),
    tab: Schema.String,
    menuOpen: Schema.Boolean,
    lastAction: Schema.String,
    dialogOpen: Schema.Boolean,
    confirmed: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({
    title: '',
    body: '',
    agreed: false,
    alerts: false,
    selectOpen: false,
    priority: 'medium',
    tab: 'overview',
    menuOpen: false,
    lastAction: 'none',
    dialogOpen: false,
    confirmed: false,
  }),
  update: {
    SetTitle: ($, { value }) => $.evolve({ title: value }),
    SetBody: ($, { value }) => $.evolve({ body: value }),
    ToggleAgreed: ($, { checked }) => $.evolve({ agreed: checked }),
    ToggleAlerts: ($, { checked }) => $.evolve({ alerts: checked }),
    SetSelectOpen: ($, { open }) => $.evolve({ selectOpen: open }),
    SetPriority: ($, { value }) => $.evolve({ priority: value, selectOpen: false }),
    SetTab: ($, { value }) => $.evolve({ tab: value }),
    SetMenuOpen: ($, { open }) => $.evolve({ menuOpen: open }),
    PickMenu: ($, { value }) => $.evolve({ lastAction: value, menuOpen: false }),
    SetDialogOpen: ($, { open }) => $.evolve({ dialogOpen: open }),
    ConfirmDialog: ($) => $.evolve({ confirmed: true, dialogOpen: false }),
  },
  view: (h, model) =>
    screen(h).children(
      heading(h, 1).children('Design System'),
      heading(h, 2).children('Controls'),
      WebCard.card(h, { raised: true }).children(
        badge(h, { label: 'Core', tone: 'accent' }),
        WebAlert.alert(h, {
          title: 'Token check',
          description: 'Semantic tokens only',
          tone: 'neutral',
        }),
        spinner(h, { label: 'Syncing' }),
        textField(h, {
          label: 'Title',
          value: model.title,
          onUpdate: (value) => Message.SetTitle({ value }),
        }),
        textArea(h, {
          label: 'Notes',
          value: model.body,
          onUpdate: (value) => Message.SetBody({ value }),
        }),
        WebCheckbox.checkbox(h, {
          key: 'agree',
          label: 'Accept terms',
          checked: model.agreed,
          onToggle: (checked) => Message.ToggleAgreed({ checked }),
        }),
        switchControl(h, {
          label: 'Enable alerts',
          checked: model.alerts,
          onToggle: (checked) => Message.ToggleAlerts({ checked }),
        }),
        select(h, {
          key: 'priority',
          label: 'Priority',
          open: model.selectOpen,
          value: model.priority,
          options: [
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
          ],
          onOpenChange: (open) => Message.SetSelectOpen({ open }),
          onSelect: (value) => Message.SetPriority({ value }),
        }),
        tabs(h, {
          key: 'sections',
          value: model.tab,
          tabs: [
            {
              value: 'overview',
              label: 'Overview',
              content: text(h).children(`Summary: ${model.title || 'empty'}`),
            },
            {
              value: 'details',
              label: 'Details',
              content: text(h).children(`Action: ${model.lastAction}`),
            },
          ],
          onSelect: (value) => Message.SetTab({ value }),
        }),
        menu(h, {
          key: 'actions',
          label: 'Actions',
          open: model.menuOpen,
          items: [
            { value: 'duplicate', label: 'Duplicate', shortcut: 'Mod+D' },
            { value: 'archive', label: 'Archive', shortcut: 'E', destructive: true },
          ],
          onOpenChange: (open) => Message.SetMenuOpen({ open }),
          onSelect: (value) => Message.PickMenu({ value }),
        }),
        button(h, {
          label: 'Open dialog',
          variant: 'primary',
          onPress: Message.SetDialogOpen({ open: true }),
        }),
        WebDialog.dialog(h, {
          key: 'confirm',
          open: model.dialogOpen,
          title: 'Confirm action',
          description: 'Proceed with update',
          confirmLabel: 'Confirm',
          onConfirm: Message.ConfirmDialog(),
          onClose: Message.SetDialogOpen({ open: false }),
          content: text(h).children('Dialog body'),
        }),
      ),
      WebList.listHeader(h).children(text(h).children(model.confirmed ? 'Confirmed' : 'Pending')),
      WebList.listNote(h).children(`Agreed:${String(model.agreed)} Alerts:${String(model.alerts)}`),
      WebList.list(h).children(
        WebList.listItem(h).children(text(h).children(`Priority:${model.priority ?? ''}`)),
      ),
    ),
});

test('web core components render and handle input, toggles, tabs, menus and dialogs', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Showcase, {});
        yield* play.expect(Locator.text('Design System')).toExist();
        yield* play.expect(Locator.text('Core')).toExist();
        yield* play.expect(Locator.text('Token check')).toExist();
        yield* play.expect(HtmlLocator.role('status', { name: 'Syncing' })).toExist();

        yield* play.type(HtmlLocator.role('textbox', { name: 'Title' }), 'Roadmap');
        yield* play.type(HtmlLocator.role('textbox', { name: 'Notes' }), 'Ship core tier');
        yield* play.expect(Locator.text('Summary: Roadmap')).toExist();

        yield* play.click(HtmlLocator.role('checkbox'));
        yield* play.click(HtmlLocator.role('switch'));
        yield* play.expect(Locator.text('Agreed:true Alerts:true')).toExist();
        expect(play.root.get(HtmlLocator.role('checkbox')).attrs?.['aria-checked']).toBe('true');
        expect(play.root.get(HtmlLocator.role('switch')).attrs?.['aria-checked']).toBe('true');

        yield* play.click(HtmlLocator.role('combobox'));
        yield* play.click(HtmlLocator.role('option', { name: 'High' }));
        yield* play.expect(Locator.text('Priority:high')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Actions' }));
        yield* play.expect(Locator.text('Mod+D')).toExist();
        yield* play.click(HtmlLocator.role('menuitem', { name: 'Archive' }));
        yield* play.click(HtmlLocator.role('tab', { name: 'Details' }));
        yield* play.expect(Locator.text('Action: archive')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Open dialog' }));
        yield* play.expect(Locator.text('Confirm action')).toExist();
        yield* play.expect(Locator.text('Dialog body')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Confirm' }));
        yield* play.expect(Locator.text('Confirmed')).toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const StepsFixture = Html.component({
  name: 'StepsFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    steps(h, {
      steps: [{ title: 'Account' }, { title: 'Property' }, { title: 'Lease' }],
      currentStep: 1,
    }),
});

test('web steps expose current, completed and inactive states', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(StepsFixture, {});
        const list = play.root.get(HtmlLocator.role('list', { name: 'Steps' }));
        expect(list.children?.map((node) => node.attrs?.['data-state'])).toEqual([
          'completed',
          'current',
          'inactive',
        ]);
        expect(list.children?.[1]?.attrs?.['aria-current']).toBe('step');
        yield* play.expect(Locator.text('Property')).toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const ComboboxFixture = Html.component({
  name: 'WebComboboxFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    combobox(h, {
      label: 'Framework',
      options: [
        { value: 'next', label: 'Next.js' },
        { value: 'astro', label: 'Astro' },
      ],
    }),
});
test('web combobox filters and selects an option', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(ComboboxFixture, {});
        yield* play.click(HtmlLocator.role('combobox'));
        yield* play.type(HtmlLocator.role('combobox', { name: 'Search…' }), 'ast');
        yield* play.expect(HtmlLocator.role('option', { name: 'Astro' })).toExist();
        yield* play.click(HtmlLocator.role('option', { name: 'Astro' }));
        expect(Locator.textOf(play.root.get(HtmlLocator.role('combobox')))).toContain('Astro');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const TimelineFixture = Html.component({
  name: 'WebTimelineFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    timeline(h, {
      items: [
        { title: 'Created', date: '9:00 AM', description: 'Record received.', variant: 'success' },
        { title: 'Needs review', variant: 'warning' },
        { title: 'Rejected', description: 'Invalid file.', variant: 'destructive' },
      ],
    }),
});

test('web timeline exposes event labels and hides decorative rail elements', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(TimelineFixture, {});
        yield* play.expect(HtmlLocator.role('list', { name: 'Timeline' })).toExist();
        yield* play
          .expect(HtmlLocator.role('listitem', { name: 'Created, 9:00 AM, Record received.' }))
          .toExist();
        yield* play.expect(HtmlLocator.role('listitem', { name: 'Needs review' })).toExist();
        const nodes = Locator.elements(play.root.container);
        expect(nodes.filter((node) => node.attrs?.['aria-hidden'] === 'true')).toHaveLength(5);
        yield* play
          .expect(HtmlLocator.role('listitem', { name: 'Rejected, Invalid file.' }))
          .toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const SkeletonFixture = Html.component({
  name: 'WebSkeletonFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      skeleton(h, { height: 9, width: '50%' }),
      skeleton(h, { height: 12, width: 12, round: true }),
      skeleton(h, { className: 'w-full' }),
    ),
});

test('web skeleton takes its size from height and width, in spacing steps or a percent', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(SkeletonFixture, {});
        const [line, avatar, bare] = play.root.container.children?.[0]?.children ?? [];
        expect(line?.attrs?.['style']).toMatch(/height:\s*calc\(var\(--spacing\) \* 9\)/u);
        expect(line?.attrs?.['style']).toMatch(/width:\s*50%/u);
        expect(avatar?.attrs?.['style']).toMatch(/width:\s*calc\(var\(--spacing\) \* 12\)/u);
        expect(avatar?.attrs?.['class']).not.toBe(line?.attrs?.['class']);
        expect(bare?.attrs?.['style']).toBeUndefined();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
