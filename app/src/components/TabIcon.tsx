import { StyleSheet, View } from "react-native";
import { COLORS } from "../theme";
import type { TabId } from "../types";

export function FondMark({ size = 28 }: { size?: number }) {
  const ring = Math.round(size * 0.68);
  const core = Math.round(size * 0.42);
  const ember = Math.round(size * 0.15);
  return (
    <View
      style={[
        styles.markBase,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <View
        style={[
          styles.markRing,
          { width: ring, height: ring, borderRadius: ring / 2 },
        ]}
      >
        <View
          style={[
            styles.markCore,
            { width: core, height: core, borderRadius: core / 2 },
          ]}
        >
          <View
            style={[
              styles.markEmber,
              { width: ember, height: ember, borderRadius: ember / 2 },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export function TabIcon({ tab, active }: { tab: TabId; active: boolean }) {
  const color = active ? COLORS.accent : COLORS.muted;
  const softFill = active ? COLORS.accentSoft : "transparent";

  if (tab === "meals") {
    // Minimalist bowl / plate mark
    return (
      <View style={styles.iconBox}>
        <View style={[styles.bowlRim, { borderColor: color }]} />
        <View style={[styles.bowlBody, { borderColor: color, backgroundColor: softFill }]} />
        <View style={[styles.bowlBase, { backgroundColor: color }]} />
      </View>
    );
  }

  if (tab === "today") {
    // Concentric compass / daily ring mark
    return (
      <View style={styles.iconBox}>
        <View style={[styles.targetOuter, { borderColor: color, backgroundColor: softFill }]}>
          <View style={[styles.targetInner, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }

  if (tab === "train") {
    // Minimalist barbell mark
    return (
      <View style={[styles.iconBox, styles.rowCenter]}>
        <View style={[styles.plateSm, { backgroundColor: color }]} />
        <View style={[styles.plateLg, { backgroundColor: color }]} />
        <View style={[styles.bar, { backgroundColor: color }]} />
        <View style={[styles.plateLg, { backgroundColor: color }]} />
        <View style={[styles.plateSm, { backgroundColor: color }]} />
      </View>
    );
  }

  // kitchen: stacked recipe cards / pantry shelves
  return (
    <View style={styles.iconBox}>
      <View style={[styles.shelfBox, { borderColor: color, backgroundColor: softFill }]}>
        <View style={[styles.shelfLine, { backgroundColor: color }]} />
        <View style={[styles.shelfLineShort, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  markBase: {
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  markRing: {
    borderWidth: 1.25,
    borderColor: "rgba(246, 244, 239, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  markCore: {
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  markEmber: {
    backgroundColor: COLORS.bg,
  },
  iconBox: {
    width: 22,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCenter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  bowlRim: {
    width: 18,
    height: 2,
    borderTopWidth: 1.75,
    marginBottom: 1,
  },
  bowlBody: {
    width: 16,
    height: 8,
    borderWidth: 1.75,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  bowlBase: {
    width: 8,
    height: 1.75,
    borderRadius: 1,
    marginTop: 1.5,
  },
  targetOuter: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  targetInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  plateSm: {
    width: 2.2,
    height: 7,
    borderRadius: 1,
    marginHorizontal: 1,
  },
  plateLg: {
    width: 2.6,
    height: 12,
    borderRadius: 1,
  },
  bar: {
    width: 7,
    height: 2,
  },
  shelfBox: {
    width: 16,
    height: 16,
    borderRadius: 3.5,
    borderWidth: 1.75,
    paddingHorizontal: 3,
    justifyContent: "space-evenly",
  },
  shelfLine: {
    height: 1.6,
    borderRadius: 1,
    width: "100%",
  },
  shelfLineShort: {
    height: 1.6,
    borderRadius: 1,
    width: "65%",
  },
});
