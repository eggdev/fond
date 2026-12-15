import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import type { BlueprintApiClient } from "../api";
import { Badge, Button, Card, ErrorBanner, ProgressBar } from "../components/Primitives";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { BlueprintSummary, CheckinPayload, Profile } from "../types";
import { cap, fmtDateShort, fmtInt, fmtNum, formatCutAlert } from "../utils";

export function TodayScreen({
  api,
  activeProfile,
  blueprint,
  loading,
  error,
  onBlueprintChange,
  onRefresh,
  onJumpToTrainDay,
  onOpenSettings,
  onToast,
}: {
  api: BlueprintApiClient;
  activeProfile: Profile;
  blueprint: BlueprintSummary | null;
  loading: boolean;
  error: string | null;
  onBlueprintChange: (next: BlueprintSummary) => void;
  onRefresh: () => Promise<void>;
  onJumpToTrainDay: (weekday: string) => void;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [weight, setWeight] = useState("");
  const [sleep, setSleep] = useState("");
  const [steps, setSteps] = useState("");
  const [creatine, setCreatine] = useState(false);
  const [workoutDone, setWorkoutDone] = useState(false);
  const [zone2Done, setZone2Done] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const ci = blueprint?.today_checkin;
    if (!ci) {
      setWeight("");
      setSleep("");
      setSteps("");
      setCreatine(false);
      setWorkoutDone(false);
      setZone2Done(false);
      setNotes("");
      return;
    }
    setWeight(ci.weight_lb != null ? String(ci.weight_lb) : "");
    setSleep(ci.sleep_hours != null ? String(ci.sleep_hours) : "");
    setSteps(ci.steps != null ? String(ci.steps) : "");
    setCreatine(Boolean(ci.creatine));
    setWorkoutDone(Boolean(ci.workout_done));
    setZone2Done(Boolean(ci.zone2_done));
    setNotes(ci.notes || "");
  }, [activeProfile.id, blueprint?.today, blueprint?.today_checkin]);

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveCheckin = async () => {
    setSaving(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const payload: CheckinPayload = {
      profile_id: activeProfile.id,
      date: blueprint?.today,
      creatine,
      workout_done: workoutDone,
      zone2_done: zone2Done,
      notes: notes.trim(),
    };

    const wNum = Number(weight.trim());
    if (weight.trim() !== "" && !Number.isNaN(wNum)) payload.weight_lb = wNum;

    const sNum = Number(steps.trim());
    if (steps.trim() !== "" && !Number.isNaN(sNum)) payload.steps = Math.round(sNum);

    const slNum = Number(sleep.trim());
    if (sleep.trim() !== "" && !Number.isNaN(slNum)) payload.sleep_hours = slNum;

    try {
      const updated = await api.postCheckin(payload);
      onBlueprintChange(updated);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onToast("Check-in saved");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save check-in", true);
    } finally {
      setSaving(false);
    }
  };

  const trend = blueprint?.weight_trend;
  const trendHistory = useMemo(() => {
    const raw =
      Array.isArray(trend?.history) && trend.history.length > 0
        ? trend.history
        : (blueprint?.recent_checkins || [])
            .filter((c) => c && c.weight_lb != null)
            .slice()
            .reverse();
    return raw
      .filter((h) => h && h.weight_lb != null && !Number.isNaN(Number(h.weight_lb)))
      .map((h) => ({ date: h.date || "", w: Number(h.weight_lb) }));
  }, [trend?.history, blueprint?.recent_checkins]);

  const trendMeta = useMemo(() => {
    const lower = String(trend?.status || "collecting").toLowerCase();
    if (lower.includes("track") || lower === "good" || lower === "ok") {
      return { label: "On Track", tone: "pine" as const };
    }
    if (lower.includes("stall") || lower.includes("slow")) {
      return { label: "Stalled", tone: "amber" as const };
    }
    if (lower.includes("fast")) {
      return { label: "Too Fast", tone: "amber" as const };
    }
    if (lower.includes("collect")) {
      return { label: "Collecting", tone: "neutral" as const };
    }
    return { label: cap(lower.replace(/_/g, " ")), tone: "neutral" as const };
  }, [trend?.status]);

  const totalDays =
    blueprint?.config?.duration_days ||
    activeProfile.blueprint?.duration_days ||
    (blueprint ? blueprint.day_number + (blueprint.days_remaining || 0) : 90) ||
    90;
  const phaseLabel = cap(blueprint?.config?.phase || activeProfile.blueprint?.phase || "cut");
  const stepsTarget = activeProfile.blueprint?.goals?.steps_daily || 9000;
  const creatineGrams = activeProfile.blueprint?.goals?.creatine_g ?? 5;
  const score = blueprint?.today_score || { completed: 0, total: 5, pillars: [] };
  const alerts = blueprint?.cut_safety_alerts || [];

  const deltaSign = Number(trend?.weekly_delta_lb || 0) > 0 ? "+" : "";
  const deltaText =
    trend?.weekly_delta_lb !== null && trend?.weekly_delta_lb !== undefined
      ? `${deltaSign}${fmtNum(trend.weekly_delta_lb, 1)} lb (${deltaSign}${fmtNum(
          trend.weekly_delta_pct,
          2
        )}%)`
      : "—";

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handlePullRefresh()}
          tintColor={COLORS.accent}
        />
      }
    >
      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => void onRefresh()}
          onOpenSettings={onOpenSettings}
        />
      ) : null}

      {!blueprint ? (
        <Card>
          <Text style={styles.emptyText}>
            {loading
              ? `Loading ${activeProfile.name}'s ${totalDays}-day Blueprint cockpit…`
              : "Pull down to load Blueprint status."}
          </Text>
        </Card>
      ) : (
        <>
          {/* Personal Blueprint Hero + 5 Pillars */}
          <Card style={styles.sectionStack}>
            <View style={styles.heroTop}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={KICKER_TEXT}>
                  {activeProfile.name}'s {fmtInt(totalDays, "90")}-Day Blueprint ·{" "}
                  {fmtDateShort(blueprint.today)}
                </Text>
                <Text style={[styles.dayCounter, TABULAR_NUMS]}>
                  Day {fmtInt(blueprint.day_number, "1")}{" "}
                  <Text style={styles.dayCounterSub}>of {fmtInt(totalDays, "90")}</Text>
                </Text>
                <View style={styles.metaRow}>
                  <Badge label={phaseLabel} tone="accent" />
                  <Badge label={`${fmtInt(blueprint.days_remaining, "0")} days left`} numeric />
                  {blueprint.today_workout?.title ? (
                    <Pressable
                      onPress={() =>
                        onJumpToTrainDay(String(blueprint.today_workout?.weekday || "").toLowerCase())
                      }
                    >
                      <Badge
                        label={`Today: ${blueprint.today_workout.title}`}
                        tone="pine"
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View style={styles.scorePill}>
                <Text style={[styles.scoreNum, TABULAR_NUMS]}>
                  {fmtInt(score.completed, "0")}/{fmtInt(score.total, "5")}
                </Text>
                <Text style={styles.scoreSub}>PILLARS</Text>
              </View>
            </View>

            <ProgressBar percent={Number(blueprint.progress_pct || 0)} tone="pine" height={7} />

            <View style={styles.pillarList}>
              {(score.pillars || []).map((p, idx) => (
                <View
                  key={p.id || `${p.label}-${idx}`}
                  style={[styles.pillarRow, p.done && styles.pillarRowDone]}
                >
                  <View style={styles.pillarLeft}>
                    <View style={[styles.pillarCheck, p.done && styles.pillarCheckDone]}>
                      {p.done ? <Text style={styles.pillarCheckMark}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pillarLabel}>{p.label}</Text>
                      {p.target ? <Text style={styles.pillarTarget}>{p.target}</Text> : null}
                    </View>
                  </View>
                  <Text style={[styles.pillarVal, TABULAR_NUMS]}>
                    {p.value || (p.done ? "Done" : "—")}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Cut-Safety Lift Alerts */}
          {alerts.length > 0 ? (
            <Card style={styles.alertCard}>
              <Text style={[KICKER_TEXT, { color: COLORS.danger }]}>
                Cut-Safety Strength Alert
              </Text>
              <Text style={styles.alertTitle}>
                &gt;10% lift drop detected — protect muscle mass
              </Text>
              {alerts.map((a, idx) => (
                <Text key={idx} style={styles.alertItem}>
                  • {formatCutAlert(a)}
                </Text>
              ))}
            </Card>
          ) : null}

          {/* Daily Check-In Card */}
          <Card style={styles.sectionStack}>
            <View>
              <Text style={KICKER_TEXT}>Daily Check-In</Text>
              <Text style={styles.cardTitle}>Log Today's Numbers</Text>
            </View>

            <View style={styles.inputPair}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Morning Weight (lb)</Text>
                <TextInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                  placeholder="185.0"
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS]}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Sleep (hours)</Text>
                <TextInput
                  value={sleep}
                  onChangeText={setSleep}
                  keyboardType="decimal-pad"
                  placeholder="7.5"
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS]}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Steps</Text>
              <View style={styles.stepsRow}>
                <TextInput
                  value={steps}
                  onChangeText={setSteps}
                  keyboardType="number-pad"
                  placeholder={String(stepsTarget)}
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS, { flex: 1 }]}
                />
                <Button
                  label="+2k"
                  variant="soft"
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const cur = Number(steps || 0);
                    setSteps(String((Number.isNaN(cur) ? 0 : cur) + 2000));
                  }}
                  textStyle={TABULAR_NUMS}
                />
              </View>
            </View>

            <View style={styles.toggleRow}>
              <TogglePill
                label={creatineGrams > 0 ? `Creatine ${creatineGrams}g` : "Creatine"}
                active={creatine}
                onToggle={() => setCreatine((v) => !v)}
              />
              <TogglePill
                label="Workout Done"
                active={workoutDone}
                onToggle={() => setWorkoutDone((v) => !v)}
              />
              <TogglePill
                label="Zone 2"
                active={zone2Done}
                onToggle={() => setZone2Done((v) => !v)}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Notes (optional)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Energy, hunger, soreness…"
                placeholderTextColor={COLORS.mutedLight}
                style={styles.input}
              />
            </View>

            <Button
              label="Save Check-In"
              onPress={() => void handleSaveCheckin()}
              variant="primary"
              loading={saving}
              fullWidth
            />
          </Card>

          {/* Weight Trend & Auto-Recalibration */}
          <Card style={styles.sectionStack}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={KICKER_TEXT}>Auto-Recalibration</Text>
                <Text style={styles.cardTitle}>Weight Trend</Text>
              </View>
              <Badge label={trendMeta.label} tone={trendMeta.tone} />
            </View>

            <WeightSparkline points={trendHistory} />

            <View style={styles.trendStats}>
              <View style={styles.trendStat}>
                <Text style={styles.trendStatLabel}>7d Avg</Text>
                <Text style={[styles.trendStatVal, TABULAR_NUMS]}>
                  {trend?.avg_7d_lb != null ? `${fmtNum(trend.avg_7d_lb, 1)} lb` : "—"}
                </Text>
              </View>
              <View style={styles.trendStat}>
                <Text style={styles.trendStatLabel}>Prior 7d</Text>
                <Text style={[styles.trendStatVal, TABULAR_NUMS]}>
                  {trend?.prev_7d_lb != null ? `${fmtNum(trend.prev_7d_lb, 1)} lb` : "—"}
                </Text>
              </View>
              <View style={styles.trendStat}>
                <Text style={styles.trendStatLabel}>Weekly Δ</Text>
                <Text style={[styles.trendStatValSm, TABULAR_NUMS]}>{deltaText}</Text>
              </View>
            </View>

            {trend?.advice ? (
              <View
                style={[
                  styles.adviceBanner,
                  trendMeta.tone === "pine"
                    ? styles.advicePine
                    : trendMeta.tone === "amber"
                    ? styles.adviceAmber
                    : null,
                ]}
              >
                <Text style={styles.adviceText}>{trend.advice}</Text>
              </View>
            ) : null}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

function TogglePill({
  label,
  active,
  onToggle,
}: {
  label: string;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onToggle();
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      style={({ pressed }) => [
        styles.togglePill,
        active && styles.togglePillOn,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[styles.togglePillText, active && styles.togglePillTextOn]}>
        {active ? "✓" : "○"} {label}
      </Text>
    </Pressable>
  );
}

function WeightSparkline({ points }: { points: Array<{ date: string; w: number }> }) {
  if (points.length === 0) {
    return (
      <View style={styles.sparkEmpty}>
        <Text style={styles.emptyText}>
          Log your morning weight above to start your 7-day rolling trend.
        </Text>
      </View>
    );
  }

  const sliced = points.slice(-14);
  const weights = sliced.map((p) => p.w);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const span = Math.max(maxW - minW, 1.5);
  const first = sliced[0];
  const last = sliced[sliced.length - 1];

  return (
    <View style={styles.sparkWrap}>
      <View style={styles.sparkChart}>
        {sliced.map((p, idx) => {
          const norm = (p.w - minW) / span;
          const heightPct = 20 + norm * 70;
          const isLast = idx === sliced.length - 1;
          return (
            <View key={`${p.date}-${idx}`} style={styles.sparkCol}>
              <View style={styles.sparkBarTrack}>
                <View
                  style={[
                    styles.sparkBar,
                    {
                      height: `${Math.round(heightPct)}%`,
                      backgroundColor: isLast ? COLORS.accent : COLORS.pineSoft,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.sparkDot,
                      { backgroundColor: isLast ? COLORS.accent : COLORS.pine },
                    ]}
                  />
                </View>
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.sparkFooter}>
        <Text style={[styles.sparkFooterText, TABULAR_NUMS]}>
          {fmtDateShort(first.date)} · {fmtNum(first.w, 1)} lb
        </Text>
        <Text style={[styles.sparkFooterText, TABULAR_NUMS]}>
          {fmtNum(minW, 1)}–{fmtNum(maxW, 1)} lb
        </Text>
        <Text style={[styles.sparkFooterText, TABULAR_NUMS]}>
          {fmtDateShort(last.date)} · {fmtNum(last.w, 1)} lb
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 28,
  },
  sectionStack: { gap: SPACING.md },
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  dayCounter: {
    fontSize: 28,
    fontWeight: "800",
    color: COLORS.ink,
    letterSpacing: -0.6,
  },
  dayCounterSub: {
    fontSize: 17,
    fontWeight: "500",
    color: COLORS.muted,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  scorePill: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 74,
  },
  scoreNum: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.pine,
  },
  scoreSub: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.7,
    color: COLORS.pine,
    marginTop: 1,
  },
  pillarList: {
    gap: 8,
  },
  pillarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  pillarRowDone: {
    backgroundColor: "#f2f8f5",
    borderColor: COLORS.pineBorder,
  },
  pillarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  pillarCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  pillarCheckDone: {
    backgroundColor: COLORS.pine,
    borderColor: COLORS.pine,
  },
  pillarCheckMark: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  pillarLabel: {
    fontSize: 14.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  pillarTarget: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 1,
  },
  pillarVal: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.inkSoft,
  },
  alertCard: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
    gap: 6,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.danger,
  },
  alertItem: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  inputPair: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  field: {
    flex: 1,
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.ink,
  },
  stepsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  toggleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  togglePill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  togglePillOn: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
  },
  togglePillText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.inkSoft,
  },
  togglePillTextOn: {
    color: COLORS.pine,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  sparkEmpty: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  sparkWrap: {
    gap: 6,
  },
  sparkChart: {
    height: 92,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 6,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
  },
  sparkCol: {
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
  },
  sparkBarTrack: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sparkBar: {
    width: "72%",
    maxWidth: 18,
    minHeight: 8,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    alignItems: "center",
  },
  sparkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: -3,
  },
  sparkFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sparkFooterText: {
    fontSize: 11.5,
    color: COLORS.muted,
  },
  trendStats: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  trendStat: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm + 2,
    gap: 2,
  },
  trendStatLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  trendStatVal: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  trendStatValSm: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.ink,
  },
  adviceBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  advicePine: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
  },
  adviceAmber: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
  },
  adviceText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: SPACING.md,
  },
});
