import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockPivotBuilderData from '@repo/design-system/ui/block-pivot-builder-data';
import type { ZoneId, Zones } from '@repo/design-system/ui/block-pivot-builder-data';
import { pivotBuilderLabels } from '@repo/design-system/ui/block-pivot-builder-options';
import * as BlockPivotBuilderState from '@repo/design-system/ui/block-pivot-builder-state';
import type {
  BlockPivotBuilderModel as Model,
  BlockPivotBuilderProps as Props,
  BlockPivotBuilderMessage,
} from '@repo/design-system/ui/block-pivot-builder-state';
import { Component } from 'effect/ui';

const definition = Component.define(BlockPivotBuilderState.blockPivotBuilderSpec);

/** The layout as the caller reads it, from the zones it just took. */
const laidOut = (zones: Zones) =>
  BlockPivotBuilderState.BlockPivotBuilderEvents.LayoutChanged({
    zones: {
      filters: zones.filters,
      columns: zones.columns,
      rows: zones.rows,
      values: zones.values,
    },
  });

/** The props' cube and words, with a zone's name as a sentence reads it. */
const ctx = (props: Props) => {
  const words = BlockAnalytics.withLabels(pivotBuilderLabels, props.labels);
  const cube = BlockPivotBuilderState.cubeFor(props);
  return { ...cube, cube, words, zoneName: (z: ZoneId) => words[z].toLowerCase() };
};

const state = {
  init: definition.init(($) => ({
    zones: $.props.defaultZones,
    hidden: [],
    folded: [],
    shade: true,
    downloads: 0,
    dragField: '',
    dragZone: '',
    dragIndex: 0,
    focusField: '',
    focusSeq: 0,
    note: '',
  })),
  update: definition.update({
    DragMoved: ($, { field, zone, index }) =>
      $.evolve({ dragField: field, dragZone: zone, dragIndex: index }),
    DragEnded: ($) => $.evolve({ dragField: '', dragZone: '', dragIndex: 0 }),
    Dropped: ($, { field, zone, index }) => {
      const { allowed, asFieldId, cube, labelOf, words, zoneName } = ctx($.props);
      const f = asFieldId(field);
      if (f === undefined) {
        return $.evolve({ dragField: '', dragZone: '', dragIndex: 0 });
      }
      const z = zone === 'pool' ? '' : BlockPivotBuilderData.asZoneId(zone);
      if (z === undefined) {
        return $.evolve({ dragField: '', dragZone: '', dragIndex: 0 });
      }
      const ok = z === '' || allowed(f, z);
      const current = BlockPivotBuilderState.toZones($.props, $.model.zones);
      if (!ok) {
        return $.evolve({
          dragField: '',
          dragZone: '',
          dragIndex: 0,
          note: BlockAnalytics.fill(words.cannotGo, { field: labelOf(f), zone: zoneName(z) }),
        });
      }
      const zones = BlockPivotBuilderData.place(cube, current, f, z, index);
      return $.evolve({
        zones,
        dragField: '',
        dragZone: '',
        dragIndex: 0,
        note: BlockAnalytics.fill(z === '' ? words.removed : words.movedTo, {
          field: labelOf(f),
          zone: z === '' ? '' : zoneName(z),
        }),
      }).emit(laidOut(zones));
    },
    Placed: ($, { field, zone }) => {
      const { asFieldId, cube, labelOf, words, zoneName } = ctx($.props);
      const f = asFieldId(field);
      const z = BlockPivotBuilderData.asZoneId(zone);
      if (f === undefined || z === undefined) {
        return $;
      }
      const zones = BlockPivotBuilderData.place(
        cube,
        BlockPivotBuilderState.toZones($.props, $.model.zones),
        f,
        z,
        Number.MAX_SAFE_INTEGER,
      );
      return $.evolve({
        zones,
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: BlockAnalytics.fill(words.movedTo, { field: labelOf(f), zone: zoneName(z) }),
      }).emit(laidOut(zones));
    },
    Nudged: ($, { field, delta }) => {
      const { asFieldId, cube, labelOf, words, zoneName } = ctx($.props);
      const f = asFieldId(field);
      if (f === undefined) {
        return $;
      }
      const zones = BlockPivotBuilderData.nudge(
        cube,
        BlockPivotBuilderState.toZones($.props, $.model.zones),
        f,
        delta,
      );
      const zone = BlockPivotBuilderData.whereOf(zones, f);
      return $.evolve({
        zones,
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note:
          zone === undefined
            ? ''
            : BlockAnalytics.fill(words.position, {
                field: labelOf(f),
                n: String(zones[zone].indexOf(f) + 1),
                count: String(zones[zone].length),
                zone: zoneName(zone),
              }),
      }).emit(laidOut(zones));
    },
    Removed: ($, { field }) => {
      const { asFieldId, cube, labelOf, words } = ctx($.props);
      const f = asFieldId(field);
      if (f === undefined) {
        return $;
      }
      const zones = BlockPivotBuilderData.place(
        cube,
        BlockPivotBuilderState.toZones($.props, $.model.zones),
        f,
        '',
        0,
      );
      return $.evolve({
        zones,
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: BlockAnalytics.fill(words.removed, { field: labelOf(f) }),
      }).emit(laidOut(zones));
    },
    Swapped: ($) => {
      const { words } = ctx($.props);
      const z = BlockPivotBuilderState.toZones($.props, $.model.zones);
      const zones = { ...z, rows: z.columns, columns: z.rows };
      return $.evolve({ zones, folded: [], note: words.swapped }).emit(laidOut(zones));
    },
    Cleared: ($) =>
      $.evolve({
        zones: BlockPivotBuilderData.EMPTY_ZONES,
        folded: [],
        note: ctx($.props).words.cleared,
      }).emit(laidOut(BlockPivotBuilderData.EMPTY_ZONES)),
    Restored: ($) =>
      $.evolve({
        zones: $.props.defaultZones,
        hidden: [],
        folded: [],
        note: ctx($.props).words.restored,
      }).emit(laidOut($.props.defaultZones)),
    Downloaded: ($, { csv }) =>
      $.evolve({ downloads: $.model.downloads + 1, note: ctx($.props).words.downloaded }).emit(
        BlockPivotBuilderState.BlockPivotBuilderEvents.DownloadAsked({ csv }),
      ),
    Retried: ($) => $.emit(BlockPivotBuilderState.BlockPivotBuilderEvents.RetryAsked()),
    Shaded: ($, { on }) => $.evolve({ shade: on }),
    Filtered: ($, { dim, value, on }) => {
      const { asDimId } = ctx($.props);
      const d = asDimId(dim);
      if (d === undefined) {
        return $;
      }
      const key = BlockPivotBuilderData.hiddenKey(d, value);
      const rest = $.model.hidden.filter((k) => k !== key);
      return $.evolve({ hidden: on ? rest : [...rest, key] });
    },
    Folded: ($, { key }) =>
      $.evolve({
        folded: $.model.folded.includes(key)
          ? $.model.folded.filter((k) => k !== key)
          : [...$.model.folded, key],
      }),
  }),
};

type Update = Component.Update<
  Model,
  typeof BlockPivotBuilderMessage.Type,
  typeof BlockPivotBuilderState.BlockPivotBuilderEvents.Type,
  Props
>;

export const blockPivotBuilderState = {
  init: state.init,
  update: ($: Update, message: typeof BlockPivotBuilderMessage.Type) => state.update($, message),
};
