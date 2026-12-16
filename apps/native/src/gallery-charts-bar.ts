import * as Native from '@effect/ui-native/Native';
import * as AdvancedBarDemos from '@repo/design-system/ui/advanced-bar-demos';
import * as AdvancedBarChart from '@repo/design-system/ui/native/advanced-bar-chart';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const rootStyle = { gap: 16, width: '100%' } as const;
const controlsStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

const BarMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const ToggleMsg = UiSchema.TaggedEnum({ Toggled: {} });

const basicKey = (key: string) => (key === 'shuffle' || key === 'rescale' ? key : 'base');
const dualKey = (key: string) => (key === 'shuffle' ? 'shuffle' : 'base');

const ChartsBarDemo = Native.component({
  name: 'GalleryChartsBar',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    key: Schema.String,
    replay: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: BarMsg,
}).make({
  init: () => ({ key: 'base', replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['rescale', 'Rescale'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: BarMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barBasicOptions(basicKey(model.key), model.replay, model.hovered),
      ),
      AdvancedBarChart.advancedBarLegend(h, {
        items: AdvancedBarDemos.barBasicLegend,
        hoveredIndex: model.hovered,
        onHoverChange: (index) => BarMsg.Hovered({ index }),
      }),
    ),
});

const ChartsBarAnnotationsDemo = Native.component({
  name: 'GalleryChartsBarAnnotations',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ dataset: Schema.Number }),
  message: ToggleMsg,
}).make({
  init: () => ({ dataset: 0 }),
  update: { Toggled: ($) => $.evolve({ dataset: ($.model.dataset + 1) % 2 }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Change data',
          onPress: ToggleMsg.Toggled(),
        }),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barAnnotationsVerticalOptions(model.dataset),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barAnnotationsHorizontalOptions(model.dataset),
      ),
    ),
});

const ChartsBarDepthDemo = Native.component({
  name: 'GalleryChartsBarDepth',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number }),
  message: BarMsg,
}).make({
  init: () => ({ key: 'single', replay: 0 }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($) => $.model,
  },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['single', 'Single'],
            ['stacked', 'Stacked'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: BarMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barDepthOptions(
          model.key === 'stacked' ? 'stacked' : 'single',
          model.replay,
        ),
      ),
    ),
});

const ChartsBarHorizontalDemo = Native.component({
  name: 'GalleryChartsBarHorizontal',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    key: Schema.String,
    replay: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: BarMsg,
}).make({
  init: () => ({ key: 'base', replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: BarMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barHorizontalOptions(dualKey(model.key), model.replay, model.hovered),
      ),
      AdvancedBarChart.advancedBarLegend(h, {
        items: AdvancedBarDemos.barBasicLegend,
        hoveredIndex: model.hovered,
        onHoverChange: (index) => BarMsg.Hovered({ index }),
      }),
    ),
});

const ChartsBarLoadingDemo = Native.component({
  name: 'GalleryChartsBarLoading',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ loaded: Schema.Boolean }),
  message: ToggleMsg,
}).make({
  init: () => ({ loaded: false }),
  update: { Toggled: ($) => $.evolve({ loaded: !$.model.loaded }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: model.loaded ? 'Unload' : 'Load',
          onPress: ToggleMsg.Toggled(),
        }),
      ),
      AdvancedBarChart.advancedBarChart(h, AdvancedBarDemos.barLoadingOptions(model.loaded)),
    ),
});

const ChartsBarPulseDemo = Native.component({
  name: 'GalleryChartsBarPulse',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ running: Schema.Boolean }),
  message: ToggleMsg,
}).make({
  init: () => ({ running: false }),
  update: { Toggled: ($) => $.evolve({ running: !$.model.running }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: model.running ? 'Pause pulse' : 'Run pulse',
          onPress: ToggleMsg.Toggled(),
        }),
      ),
      AdvancedBarChart.advancedBarChart(h, AdvancedBarDemos.barPulseOptions(model.running)),
    ),
});

const ChartsBarSquaresDemo = Native.component({
  name: 'GalleryChartsBarSquares',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number }),
  message: BarMsg,
}).make({
  init: () => ({ key: 'base', replay: 0 }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($) => $.model,
  },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: BarMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barSquaresOptions(dualKey(model.key), model.replay),
      ),
    ),
});

const ChartsBarStackedDemo = Native.component({
  name: 'GalleryChartsBarStacked',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    key: Schema.String,
    replay: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: BarMsg,
}).make({
  init: () => ({ key: 'base', replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: BarMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedBarChart.advancedBarChart(
        h,
        AdvancedBarDemos.barStackedOptions(dualKey(model.key), model.replay, model.hovered),
      ),
      AdvancedBarChart.advancedBarLegend(h, {
        items: AdvancedBarDemos.barStackedLegend,
        hoveredIndex: model.hovered,
        onHoverChange: (index) => BarMsg.Hovered({ index }),
      }),
    ),
});

export function galleryChartsBar<M>(h: ThemedH<M>) {
  return {
    'charts-bar': () => ChartsBarDemo(h, { key: 'charts-bar' }),
    'charts-bar-annotations': () => ChartsBarAnnotationsDemo(h, { key: 'charts-bar-annotations' }),
    'charts-bar-depth': () => ChartsBarDepthDemo(h, { key: 'charts-bar-depth' }),
    'charts-bar-horizontal': () => ChartsBarHorizontalDemo(h, { key: 'charts-bar-horizontal' }),
    'charts-bar-loading': () => ChartsBarLoadingDemo(h, { key: 'charts-bar-loading' }),
    'charts-bar-pulse': () => ChartsBarPulseDemo(h, { key: 'charts-bar-pulse' }),
    'charts-bar-squares': () => ChartsBarSquaresDemo(h, { key: 'charts-bar-squares' }),
    'charts-bar-stacked': () => ChartsBarStackedDemo(h, { key: 'charts-bar-stacked' }),
  };
}
