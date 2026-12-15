import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { avatar as uiAvatar } from '@repo/design-system/ui/native/avatar';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import * as NativeDialog from '@repo/design-system/ui/native/dialog';
import { heading } from '@repo/design-system/ui/native/heading';
import * as NativeList from '@repo/design-system/ui/native/list';
import { menu } from '@repo/design-system/ui/native/menu';
import { notification } from '@repo/design-system/ui/native/notification';
import { screen } from '@repo/design-system/ui/native/screen';
import { select } from '@repo/design-system/ui/native/select';
import { skeleton as uiSkeleton } from '@repo/design-system/ui/native/skeleton';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { tabBar } from '@repo/design-system/ui/native/tab-bar';
import { tabs } from '@repo/design-system/ui/native/tabs';
import { text } from '@repo/design-system/ui/native/text';
import { textArea } from '@repo/design-system/ui/native/text-area';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { Refrigerator, Sun } from 'lucide';
import { expect, test } from 'vitest';

const byLabel = (label: string): Locator.Locator =>
  Locator.make(`label ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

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

const Showcase = Native.component({
  name: 'NativeDesignSystemShowcase',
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
  reads: Theme.nativeThemeReads,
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
      Theme.header(h).children(heading(h, 1).children('Design System')),
      heading(h, 2).children('Controls'),
      NativeCard.card(h, { raised: true }).children(
        badge(h, { label: 'Core', tone: 'accent' }),
        NativeAlert.alert(h, {
          title: 'Token check',
          description: 'Semantic tokens only',
          tone: 'danger',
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
        NativeCheckbox.checkbox(h, {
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
        NativeDialog.dialog(h, {
          open: model.dialogOpen,
          title: 'Confirm action',
          description: 'Proceed with update',
          confirmLabel: 'Confirm',
          onConfirm: Message.ConfirmDialog(),
          onClose: Message.SetDialogOpen({ open: false }),
          content: text(h).children('Dialog body'),
        }),
      ),
      NativeList.listHeader(h).children(
        text(h).children(model.confirmed ? 'Confirmed' : 'Pending'),
      ),
      NativeList.listNote(h).children(
        `Agreed:${String(model.agreed)} Alerts:${String(model.alerts)}`,
      ),
      NativeList.list(h).children(
        NativeList.listItem(h).children(text(h).children(`Priority:${model.priority ?? ''}`)),
      ),
      NativeList.listRow(h, { first: true, last: true }).children(text(h).children('Row')),
    ),
});

const Root = Native.component({
  name: 'NativeDesignSystemRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Showcase(h, {}) }),
});

const SkeletonView = Native.component({
  name: 'NativeSkeletonTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      uiSkeleton(h, { width: 10, height: 3 }),
      uiSkeleton(h, { width: '50%', height: 12, round: true }),
    ),
});
const SkeletonRoot = Native.component({
  name: 'NativeSkeletonRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => SkeletonView(h, {}) }),
});

test('native skeleton takes its size in spacing steps, pulses at rest and stops for reduced motion', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(SkeletonRoot, {});
        yield* TestHost.settle;
        const skeleton = () =>
          play.root.get(
            Locator.make('skeleton', (root) =>
              Locator.elements(root).filter((node) => node.props?.['width'] === 40),
            ),
          );
        expect(skeleton().props?.['animation']).toMatchObject({ opacity: { value: 0.5 } });
        expect(skeleton().props).toMatchObject({ width: 40, height: 12 });
        device.setAccessibility('reduceMotion', true);
        yield* TestHost.settle;
        expect(skeleton().props?.['animation']).toBeUndefined();
        expect(skeleton().props).toMatchObject({ width: 40, height: 12 });
        const avatar = play.root.get(
          Locator.make('avatar', (root) =>
            Locator.elements(root).filter((node) => node.props?.['width'] === '50%'),
          ),
        );
        expect(avatar.props).toMatchObject({ height: 48, borderRadius: 9999 });
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
});

test('native core components render, respond to interaction and react to theme changes', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(Root, {});

        yield* play.expect(Locator.text('Design System')).toExist();
        yield* play.expect(Locator.text('Core')).toExist();
        yield* play.expect(byLabel('Syncing')).toExist();

        yield* play.fire(byLabel('Title'), 'input', { value: 'Roadmap' });
        yield* play.fire(byLabel('Notes'), 'input', { value: 'Ship native tier' });
        yield* play.expect(Locator.text('Summary: Roadmap')).toExist();

        yield* play.fire(byLabel('Accept terms'), 'press', {});
        yield* play.fire(byLabel('Enable alerts'), 'change', { checked: true });
        yield* play.expect(Locator.text('Agreed:true Alerts:true')).toExist();

        yield* play.fire(byLabel('Priority'), 'press', {});
        yield* play.fire(byLabel('Cancel'), 'press', {});
        yield* play.expect(Locator.text('Priority:medium')).toExist();

        yield* play.fire(byLabel('Priority'), 'press', {});
        yield* play.fire(byLabel('High'), 'press', {});
        yield* play.expect(Locator.text('Priority:high')).toExist();

        yield* play.fire(byLabel('Actions'), 'press', {});
        yield* play.expect(Locator.text('Mod+D')).toExist();
        yield* play.fire(byLabel('Archive'), 'press', {});
        yield* play.fire(byLabel('Details'), 'press', {});
        yield* play.expect(Locator.text('Action: archive')).toExist();

        yield* play.fire(byLabel('Open dialog'), 'press', {});
        yield* play.expect(Locator.text('Confirm action')).toExist();
        yield* play.expect(Locator.text('Dialog body')).toExist();
        yield* play.fire(byLabel('Confirm'), 'press', {});
        yield* play.expect(Locator.text('Confirmed')).toExist();

        device.setColorScheme('dark');
        yield* TestHost.settle;
        expect(play.root.get(byLabel('Title')).props?.['color']).toBe(
          NativeTokens.nativeTokens.dark.fg,
        );
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
});

const NotificationMessage = UiSchema.TaggedEnum({ Dismissed: { id: Schema.String } });
const NotificationSample = Native.component({
  name: 'NativeNotificationAdapterTest',
  model: Schema.Struct({ dismissed: Schema.Boolean }),
  message: NotificationMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ dismissed: false }),
  update: { Dismissed: ($) => $.evolve({ dismissed: true }) },
  view: (h, model) =>
    model.dismissed
      ? h.view.children()
      : (notification(h, {
          id: 'payment',
          title: 'Payment received',
          description: 'March payment processed.',
          onDismiss: () => NotificationMessage.Dismissed({ id: 'payment' }),
        }) ?? h.view.children()),
});
const NotificationRoot = Native.component({
  name: 'NativeNotificationAdapterRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => NotificationSample(h, {}) }),
});

test('native notification dismiss dispatch removes it from source state', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(NotificationRoot, {});
        yield* play.expect(Locator.text('Payment received')).toExist();
        const dismiss = byLabel('Dismiss');
        yield* play.fire(dismiss, 'press', {});
        yield* TestHost.settle;
        expect(
          Locator.elements(play.root.container).filter((node) => node.text === 'Payment received'),
        ).toHaveLength(0);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
    ),
  );
});

const AvatarSample = Native.component({
  name: 'NativeAvatarSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    uiAvatar(h, {
      key: 'avatar-test',
      src: 'https://example.com/avatar.png',
      view: (parts) =>
        parts
          .root()
          .children(
            parts.image({ alt: 'Profile photo' }),
            parts.fallback()?.children(h.text.children('AB')),
          ),
    }),
});
const AvatarRoot = Native.component({
  name: 'NativeAvatarRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => AvatarSample(h, {}) }),
});

test('native avatar shows fallback after failure and image after successful load', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(AvatarRoot, {});
      const image = Locator.tag('image');
      const fallback = Locator.text('AB');
      expect(play.root.get(fallback)).toBeDefined();
      yield* play.fire(image, 'error', { error: 'network error' });
      yield* TestHost.settle;
      expect(play.root.get(fallback)).toBeDefined();
      yield* play.fire(image, 'load', {
        source: { uri: 'https://example.com/avatar.png', width: 40, height: 40 },
      });
      yield* TestHost.settle;
      expect(play.root.query(fallback)).toBeUndefined();
      expect(play.root.get(image).props?.['accessible']).toBe(true);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const TabBarMessage = UiSchema.TaggedEnum({ Pick: { key: Schema.String } });
const TabBarSample = Native.component({
  name: 'NativeTabBarSample',
  model: Schema.Struct({ active: Schema.String }),
  message: TabBarMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ active: 'today' }),
  update: { Pick: ($, { key }) => $.evolve({ active: key }) },
  view: (h, model) =>
    h.view.style({ flex: 1 }).children(
      screen(h, { insetBottom: false }).children(h.text.children(`Tab:${model.active}`)),
      tabBar(h, {
        label: 'Fond navigation',
        items: [
          {
            key: 'today',
            label: 'Today',
            icon: Sun,
            active: model.active === 'today',
            onPress: TabBarMessage.Pick({ key: 'today' }),
          },
          {
            key: 'pantry',
            label: 'Pantry',
            icon: Refrigerator,
            active: model.active === 'pantry',
            onPress: TabBarMessage.Pick({ key: 'pantry' }),
          },
        ],
      }),
    ),
});
const TabBarRoot = Native.component({
  name: 'NativeTabBarRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => TabBarSample(h, {}) }),
});

test('native tabBar sets accessibilityState.selected, dispatches onPress, and avoids duplicate SafeArea with screen insetBottom: false', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(TabBarRoot, {});
      yield* TestHost.settle;
      const safeAreas = Locator.elements(play.root.container).filter((n) => n.tag === 'safeArea');
      expect(safeAreas).toHaveLength(1);
      expect(safeAreas[0]?.props?.['accessibilityRole']).toBe('tablist');
      expect(play.root.get(byLabel('Today')).props?.['accessibilityRole']).toBe('tab');
      expect(play.root.get(byLabel('Today')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
      expect(play.root.get(byLabel('Pantry')).props?.['accessibilityState']).toEqual({
        selected: false,
      });
      yield* play.fire(byLabel('Pantry'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(byLabel('Pantry')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
      yield* play.expect(Locator.text('Tab:pantry')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
