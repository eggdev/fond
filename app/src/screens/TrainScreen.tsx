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
import { Badge, Button, Card, ErrorBanner, type BadgeTone } from "../components/Primitives";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { Profile, ProgramExercise, ProgramMeta, ProgramPayload } from "../types";
import {
  buildPrefillReps,
  cap,
  fmtDateShort,
  fmtInt,
  fmtNum,
  formatCutAlert,
  formatLastReps,
  getProgramName,
  SHORT_DAYS,
} from "../utils";

export function TrainScreen({
  api,
  activeProfile,
  programs,
  program,
  selectedWeekday,
  loading,
  error,
  onSelectWeekday,
  onProgramChange,
  onRefresh,
  onOpenPlayer,
  onOpenProfile,
  onOpenSettings,
  onToast,
}: {
  api: BlueprintApiClient;
  activeProfile: Profile;
  programs: ProgramMeta[];
  program: ProgramPayload | null;
  selectedWeekday: string | null;
  loading: boolean;
  error: string | null;
  onSelectWeekday: (weekday: string) => void;
  onProgramChange: (next: ProgramPayload) => void;
  onRefresh: () => Promise<void>;
  onOpenPlayer: (dayId: string, title: string, pelotonMode: boolean) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);

  const days = program?.days || [];
  const alerts = program?.cut_safety_alerts || [];

  const selectedDay = useMemo(() => {
    if (!days.length) return null;
    const match = days.find(
      (d) => d.weekday.toLowerCase() === String(selectedWeekday || "").toLowerCase()
    );
    return match || days[0];
  }, [days, selectedWeekday]);

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogSet = async (exerciseId: string, weightRaw: string, repsRaw: string) => {
    const weight = Number(weightRaw.trim());
    if (weightRaw.trim() === "" || Number.isNaN(weight) || weight < 0) {
      onToast("Enter a valid weight (0 or higher)", true);
      return;
    }
    const parsedReps = repsRaw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (!parsedReps.length || parsedReps.some((n) => !Number.isInteger(n) || n <= 0)) {
      onToast("Enter comma-separated reps (e.g. 8,8,8,8)", true);
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.postLift({
        profile_id: activeProfile.id,
        exercise_id: exerciseId,
        weight_lb: weight,
        reps: parsedReps.join(","),
      });
      if (res.program) {
        onProgramChange(res.program);
      } else {
        await onRefresh();
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onToast("Lift logged — overload updated");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not log lift", true);
    }
  };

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

      {!program ? (
        <Card>
          <Text style={styles.emptyText}>
            {loading
              ? `Loading ${activeProfile.name}'s training program…`
              : "Pull down to load your training week."}
          </Text>
        </Card>
      ) : (
        <>
          {/* Active Program Banner */}
          <Card tight style={styles.programBanner}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={KICKER_TEXT}>{activeProfile.name}'s Program</Text>
              <Text style={styles.programBannerTitle} numberOfLines={2}>
                {program.name || getProgramName(activeProfile.fitness?.program_id, programs)}
              </Text>
            </View>
            <Button
              label="Change Program"
              onPress={onOpenProfile}
              variant="soft"
              compact
            />
          </Card>

          {/* Horizontal 7-Day Selector */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
          >
            {days.map((d) => {
              const wd = d.weekday.toLowerCase();
              const isSelected = selectedDay?.weekday.toLowerCase() === wd;
              const kindLower = String(d.kind || "").toLowerCase();
              const isStrength =
                kindLower.includes("strength") ||
                kindLower.includes("lift") ||
                (d.exercises && d.exercises.length > 0);
              const isZone2 =
                kindLower.includes("zone") ||
                kindLower.includes("cardio") ||
                kindLower.includes("ride");
              const shortLabel = isStrength
                ? (d.title || "").split(/[—-]/)[0].replace(/strength/i, "").trim().slice(0, 9) || "Lift"
                : isZone2
                ? "Zone 2"
                : "Rest";

              return (
                <Pressable
                  key={wd}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSelectWeekday(wd);
                  }}
                  style={[styles.dayPill, isSelected && styles.dayPillSelected]}
                >
                  <Text style={[styles.dayPillWd, isSelected && styles.dayPillTextSelected]}>
                    {SHORT_DAYS[wd] || cap(wd).slice(0, 3)}
                  </Text>
                  <Text
                    style={[styles.dayPillShort, isSelected && styles.dayPillSubSelected]}
                    numberOfLines={1}
                  >
                    {shortLabel}
                  </Text>
                  <View
                    style={[
                      styles.dayDot,
                      isStrength
                        ? styles.dayDotStrength
                        : isZone2
                        ? styles.dayDotZone2
                        : styles.dayDotRest,
                    ]}
                  />
                </Pressable>
              );
            })}
          </ScrollView>

          {alerts.length > 0 ? (
            <Card style={styles.alertCard}>
              <Text style={[KICKER_TEXT, { color: COLORS.danger }]}>Cut-Safety Alerts</Text>
              {alerts.map((a, idx) => (
                <Text key={idx} style={styles.alertItem}>
                  • {formatCutAlert(a)}
                </Text>
              ))}
            </Card>
          ) : null}

          {selectedDay ? (
            <>
              {/* Selected Day Header Card */}
              <Card style={styles.sectionStack}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={KICKER_TEXT}>
                      {cap(selectedDay.weekday)} ·{" "}
                      {cap(String(selectedDay.kind || "session").replace(/_/g, " "))}
                    </Text>
                    <Text style={styles.dayTitle}>{selectedDay.title || "Training Day"}</Text>
                  </View>
                  <View style={styles.badgeCol}>
                    {selectedDay.minutes ? (
                      <Badge label={`${fmtInt(selectedDay.minutes)} min`} numeric />
                    ) : null}
                    {selectedDay.optional ? <Badge label="Optional" /> : null}
                  </View>
                </View>

                {selectedDay.day_id ? (
                  <View style={styles.playerButtons}>
                    <Button
                      label="Open Follow-Along Player"
                      onPress={() =>
                        onOpenPlayer(
                          selectedDay.day_id as string,
                          selectedDay.title || cap(selectedDay.weekday),
                          false
                        )
                      }
                      variant="pine"
                      fullWidth
                    />
                    <Button
                      label="Peloton Screen Mode"
                      onPress={() =>
                        onOpenPlayer(
                          selectedDay.day_id as string,
                          selectedDay.title || cap(selectedDay.weekday),
                          true
                        )
                      }
                      variant="ink"
                      fullWidth
                    />
                  </View>
                ) : null}
              </Card>

              {/* Exercises or Zone 2 / Rest Guidance */}
              {selectedDay.exercises && selectedDay.exercises.length > 0 ? (
                selectedDay.exercises.map((ex) => (
                  <ExerciseCard key={ex.id} exercise={ex} onLogSet={handleLogSet} />
                ))
              ) : (
                <Card style={styles.sectionStackSm}>
                  <Text style={styles.cardTitle}>
                    {String(selectedDay.kind || "").toLowerCase().includes("zone")
                      ? "Zone 2 Aerobic Conditioning"
                      : "Active Recovery & Steps"}
                  </Text>
                  <Text style={styles.guidanceText}>
                    {String(selectedDay.kind || "").toLowerCase().includes("zone")
                      ? "Hold conversational Zone 2 pace (60–70% max HR, nose-breathing test) on Peloton or incline walk. Log Zone 2 on the Today tab when done."
                      : `Rest day — hit ${fmtInt(activeProfile.blueprint?.goals?.steps_daily || 9000)} steps, stay on protein target, and sleep ${activeProfile.blueprint?.goals?.sleep_hours_range?.[0] ?? 7}–${activeProfile.blueprint?.goals?.sleep_hours_range?.[1] ?? 9} hours to lock in gains.`}
                  </Text>
                </Card>
              )}
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function ExerciseCard({
  exercise,
  onLogSet,
}: {
  exercise: ProgramExercise;
  onLogSet: (exerciseId: string, weightRaw: string, repsRaw: string) => Promise<void>;
}) {
  const prog = exercise.progression;
  const prefillWeight =
    prog?.recommended_weight_lb != null
      ? String(prog.recommended_weight_lb)
      : prog?.last_weight_lb != null
      ? String(prog.last_weight_lb)
      : "";
  const prefillReps = buildPrefillReps(exercise);

  const [weight, setWeight] = useState(prefillWeight);
  const [reps, setReps] = useState(prefillReps);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setWeight(prefillWeight);
    setReps(prefillReps);
  }, [prefillWeight, prefillReps, exercise.id]);

  const status = String(prog?.status || "new").toLowerCase();
  let badgeTone: BadgeTone = "neutral";
  let badgeLabel = "New";
  if (status === "ready_to_increase") {
    badgeTone = "amber";
    const inc = prog?.increment_lb ? `+${fmtNum(prog.increment_lb, 1)} lb` : "Bump";
    badgeLabel = `Ready to ${inc}`;
  } else if (status === "building") {
    badgeTone = "pine";
    badgeLabel = "Building";
  } else if (status === "regression_alert") {
    badgeTone = "danger";
    badgeLabel = "Cut Alert";
  }

  const lastRepsText = formatLastReps(prog?.last_reps);
  const lastLine =
    prog?.last_weight_lb != null || lastRepsText
      ? `Last: ${prog?.last_weight_lb != null ? `${fmtNum(prog.last_weight_lb, 1)} lb` : "BW"}${
          lastRepsText ? ` · ${lastRepsText}` : ""
        }${prog?.last_date ? ` (${fmtDateShort(prog.last_date)})` : ""}`
      : "No sessions logged yet";

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await onLogSet(exercise.id, weight, reps);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card style={styles.sectionStackSm}>
      <View style={styles.exerciseHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exerciseName}>{exercise.name || exercise.id}</Text>
          <Text style={[styles.exercisePresc, TABULAR_NUMS]}>
            {fmtInt(exercise.sets || prog?.target_sets || 3)} sets ×{" "}
            {fmtInt(exercise.rep_min || 8)}–{fmtInt(exercise.rep_max || 12)} reps · {lastLine}
          </Text>
        </View>
        <Badge label={badgeLabel} tone={badgeTone} />
      </View>

      {prog?.cue ? <Text style={styles.exerciseCue}>{prog.cue}</Text> : null}

      <View style={styles.liftRow}>
        <View style={styles.liftFieldWeight}>
          <Text style={styles.fieldLabel}>Weight (lb)</Text>
          <TextInput
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={COLORS.mutedLight}
            style={[styles.input, TABULAR_NUMS]}
          />
        </View>
        <View style={styles.liftFieldReps}>
          <Text style={styles.fieldLabel}>Reps per set</Text>
          <TextInput
            value={reps}
            onChangeText={setReps}
            placeholder="8,8,8,8"
            placeholderTextColor={COLORS.mutedLight}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, TABULAR_NUMS]}
          />
        </View>
        <View style={styles.liftBtnWrap}>
          <Button
            label="Log Set"
            onPress={() => void handleSubmit()}
            variant="primary"
            loading={submitting}
          />
        </View>
      </View>
    </Card>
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
  sectionStackSm: { gap: SPACING.sm + 2 },
  programBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  programBannerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
    letterSpacing: -0.2,
  },
  dayStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  dayPill: {
    minWidth: 74,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 3,
  },
  dayPillSelected: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  dayPillWd: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.ink,
  },
  dayPillTextSelected: {
    color: COLORS.white,
  },
  dayPillShort: {
    fontSize: 11.5,
    color: COLORS.muted,
    maxWidth: 70,
  },
  dayPillSubSelected: {
    color: "rgba(246, 244, 239, 0.78)",
  },
  dayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  dayDotStrength: { backgroundColor: COLORS.pine },
  dayDotZone2: { backgroundColor: COLORS.accent },
  dayDotRest: { backgroundColor: COLORS.borderStrong },
  alertCard: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
    gap: 6,
  },
  alertItem: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  dayTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
    letterSpacing: -0.3,
  },
  badgeCol: {
    alignItems: "flex-end",
    gap: 4,
  },
  playerButtons: {
    gap: SPACING.sm,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.ink,
  },
  guidanceText: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.muted,
  },
  exerciseHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  exercisePresc: {
    fontSize: 12.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  exerciseCue: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.pine,
    backgroundColor: COLORS.pineSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    overflow: "hidden",
  },
  liftRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: SPACING.sm,
  },
  liftFieldWeight: {
    width: 86,
    gap: 4,
  },
  liftFieldReps: {
    flex: 1,
    gap: 4,
  },
  liftBtnWrap: {
    justifyContent: "flex-end",
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    fontSize: 16,
    color: COLORS.ink,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: SPACING.lg,
  },
});
