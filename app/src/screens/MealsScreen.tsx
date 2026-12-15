import { useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import type { BlueprintApiClient } from "../api";
import { Badge, Button, Card, ErrorBanner, ProgressBar } from "../components/Primitives";
import { SheetModal } from "../components/SheetModal";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type {
  Ballot,
  BallotDay,
  BallotMealSlot,
  BlueprintSummary,
  GroceryItem,
  Profile,
  Recipe,
} from "../types";
import {
  cap,
  fmtDateShort,
  fmtInt,
  fmtWeekRange,
  getMealMacrosForProfile,
  getMembers,
  isApprovedVote,
  MEAL_LABELS,
  memberShortInitial,
  pct,
  SHORT_DAYS,
} from "../utils";

export function MealsScreen({
  api,
  apiOrigin,
  ballot,
  blueprint,
  recipes,
  profiles,
  activeProfile,
  loading,
  error,
  onBallotChange,
  onRefresh,
  onEnsureRecipes,
  onOpenRecipe,
  onJumpToTrainDay,
  onOpenSettings,
  onToast,
}: {
  api: BlueprintApiClient;
  apiOrigin: string;
  ballot: Ballot | null;
  blueprint: BlueprintSummary | null;
  recipes: Recipe[] | null;
  profiles: Profile[];
  activeProfile: Profile;
  loading: boolean;
  error: string | null;
  onBallotChange: (next: Ballot) => void;
  onRefresh: () => Promise<void>;
  onEnsureRecipes: () => Promise<Recipe[]>;
  onOpenRecipe: (recipeId: string) => void;
  onJumpToTrainDay: (weekday: string) => void;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [redrafting, setRedrafting] = useState(false);
  const [redraftArmed, setRedraftArmed] = useState(false);
  const redraftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cravings
  const [cravingQuery, setCravingQuery] = useState("");
  const [cravingLoading, setCravingLoading] = useState(false);
  const [cravingResults, setCravingResults] = useState<Recipe[] | null>(null);
  const [cravingSlots, setCravingSlots] = useState<Record<string, string>>({});
  const [applyingCravingId, setApplyingCravingId] = useState<string | null>(null);

  // Modals
  const [swapTarget, setSwapTarget] = useState<{ date: string; meal: string } | null>(null);
  const [swapSearch, setSwapSearch] = useState("");
  const [flexNote, setFlexNote] = useState("");
  const [votingKey, setVotingKey] = useState<string | null>(null);
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (redraftTimerRef.current) clearTimeout(redraftTimerRef.current);
    };
  }, []);

  const activeProfileId = activeProfile.id;

  const members = useMemo(() => {
    const list = getMembers(ballot, blueprint, profiles);
    return list.slice().sort((a, b) => {
      if (a.id === activeProfileId) return -1;
      if (b.id === activeProfileId) return 1;
      return 0;
    });
  }, [ballot, blueprint, profiles, activeProfileId]);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.id, m.name);
    }
    return map;
  }, [members]);

  const slotOptions = useMemo(() => {
    const out: Array<{ value: string; label: string; isDinner: boolean; isFlex: boolean }> = [];
    if (!ballot?.days) return out;
    for (const d of ballot.days) {
      for (const m of d.meals || []) {
        if (m.meal === "dinner" || m.meal === "lunch") {
          const shortWd = SHORT_DAYS[d.weekday.toLowerCase()] || cap(d.weekday);
          const mealLbl = MEAL_LABELS[m.meal] || cap(m.meal);
          out.push({
            value: `${d.date}|${m.meal}`,
            label: `${shortWd} ${mealLbl}`,
            isDinner: m.meal === "dinner",
            isFlex: Boolean(m.flex || m.out),
          });
        }
      }
    }
    return out;
  }, [ballot]);

  const defaultCravingSlot = useMemo(() => {
    const preferred = slotOptions.find((s) => s.isDinner && !s.isFlex) || slotOptions[0];
    return preferred?.value || "";
  }, [slotOptions]);

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleKeepVote = async (date: string, meal: string) => {
    if (!ballot) return;
    const key = `${date}|${meal}`;
    setVotingKey(key);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const updated = await api.voteBallot(ballot.start, {
        date,
        meal,
        member: activeProfileId,
        action: "keep",
      });
      onBallotChange(updated);
      onToast("Vote saved");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save vote", true);
    } finally {
      setVotingKey(null);
    }
  };

  const handleOpenSwap = (day: BallotDay, slot: BallotMealSlot) => {
    setSwapTarget({ date: day.date, meal: slot.meal });
    setSwapSearch("");
    setFlexNote(slot.out || "");
    if (!recipes) {
      void onEnsureRecipes();
    }
  };

  const handleCommitSwap = async (
    payload: {
      action: "swap" | "flex" | "leftovers";
      recipe?: string;
      out?: string;
      leftovers?: boolean;
    },
    successMsg: string
  ) => {
    if (!ballot || !swapTarget) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const updated = await api.voteBallot(ballot.start, {
        date: swapTarget.date,
        meal: swapTarget.meal,
        member: activeProfileId,
        ...payload,
      });
      onBallotChange(updated);
      setSwapTarget(null);
      onToast(successMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update meal", true);
    }
  };

  const handleFinalize = async () => {
    if (!ballot) return;
    setFinalizing(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.finalizeBallot(ballot.start);
      if (res.ballot) {
        onBallotChange(res.ballot);
      } else {
        await onRefresh();
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onToast("Week finalized — grocery list & calendar updated");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Finalize failed", true);
    } finally {
      setFinalizing(false);
    }
  };

  const handleRedraft = async () => {
    if (!redraftArmed) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setRedraftArmed(true);
      if (redraftTimerRef.current) clearTimeout(redraftTimerRef.current);
      redraftTimerRef.current = setTimeout(() => setRedraftArmed(false), 4500);
      return;
    }
    setRedraftArmed(false);
    if (redraftTimerRef.current) clearTimeout(redraftTimerRef.current);
    setRedrafting(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const fresh = await api.draftBallot({
        start: ballot?.start,
        force: true,
      });
      onBallotChange(fresh);
      setCravingResults(null);
      onToast("Fresh weekly draft generated");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Re-draft failed", true);
    } finally {
      setRedrafting(false);
    }
  };

  const handleCravingSearch = async () => {
    if (!ballot) return;
    const clean = cravingQuery.trim();
    if (!clean) {
      setCravingResults(null);
      return;
    }
    setCravingLoading(true);
    try {
      const res = await api.postCraving(ballot.start, {
        member: activeProfileId,
        text: clean,
      });
      if (res.ballot) onBallotChange(res.ballot);
      setCravingResults(Array.isArray(res.matches) ? res.matches : []);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Craving search failed", true);
    } finally {
      setCravingLoading(false);
    }
  };

  const handleApplyCraving = async (recipeId: string) => {
    if (!ballot) return;
    const chosen = cravingSlots[recipeId] || defaultCravingSlot;
    if (!chosen) return;
    const [date, meal] = chosen.split("|");
    if (!date || !meal) return;
    setApplyingCravingId(recipeId);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.postCraving(ballot.start, {
        member: activeProfileId,
        text: cravingQuery.trim() || recipeId,
        date,
        meal,
        apply_recipe_id: recipeId,
      });
      if (res.ballot) onBallotChange(res.ballot);
      setCravingResults(null);
      setCravingQuery("");
      onToast("Craving added to the week");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not add craving", true);
    } finally {
      setApplyingCravingId(null);
    }
  };

  const handleGroceryToggle = async (itemKey: string, nextChecked: boolean) => {
    if (!ballot) return;
    void Haptics.selectionAsync();
    // Optimistic update
    const prevBallot = ballot;
    const optimisticList = (ballot.grocery_preview || []).map((g) => {
      const key = g.item || g.name || g.text || "";
      return key === itemKey ? { ...g, checked: nextChecked } : g;
    });
    onBallotChange({ ...ballot, grocery_preview: optimisticList });

    try {
      const res = await api.toggleGroceryCheck(ballot.start, {
        item: itemKey,
        checked: nextChecked,
      });
      if (res.ballot) {
        onBallotChange(res.ballot);
      }
    } catch (err) {
      onBallotChange(prevBallot);
      onToast(err instanceof Error ? err.message : "Could not sync grocery item", true);
    }
  };

  const handleCopyRemainingGrocery = async () => {
    const remaining = (ballot?.grocery_preview || [])
      .filter((g) => !g.checked)
      .map((g) => `- ${g.text || g.name || g.item || ""}`);
    if (!remaining.length) {
      onToast("All grocery items are checked off");
      return;
    }
    await Clipboard.setStringAsync(remaining.join("\n"));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onToast(`Copied ${remaining.length} items`);
  };

  const calendarHttpUrl = useMemo(() => {
    const path = blueprint?.calendar_url || "/calendar.ics";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${apiOrigin}${path.startsWith("/") ? path : `/${path}`}`;
  }, [apiOrigin, blueprint?.calendar_url]);

  const calendarWebcalUrl = useMemo(
    () => calendarHttpUrl.replace(/^https?:/, "webcal:"),
    [calendarHttpUrl]
  );

  // Swap modal derived data
  const swapContext = useMemo(() => {
    if (!ballot || !swapTarget) return null;
    const day = (ballot.days || []).find((d) => d.date === swapTarget.date);
    const slot = day?.meals.find((m) => m.meal === swapTarget.meal);
    if (!day || !slot) return null;
    return { day, slot };
  }, [ballot, swapTarget]);

  const swapOptions = useMemo(() => {
    if (!swapContext) return { heading: "", items: [] as Recipe[], isAlt: false };
    const q = swapSearch.trim().toLowerCase();
    const all = recipes || [];
    if (q) {
      const matches = all
        .filter((r) =>
          [r.name, r.cuisine, r.protein_type].filter(Boolean).join(" ").toLowerCase().includes(q)
        )
        .slice(0, 15);
      return { heading: `Matching Recipes (${matches.length})`, items: matches, isAlt: false };
    }
    const alts = Array.isArray(swapContext.slot.alternatives) ? swapContext.slot.alternatives : [];
    if (alts.length) {
      return { heading: "Top Ranked Swaps for This Slot", items: alts, isAlt: true };
    }
    return { heading: "All Recipes", items: all.slice(0, 14), isAlt: false };
  }, [swapContext, swapSearch, recipes]);

  const groceryList = ballot?.grocery_preview || [];
  const uncheckedGrocery = groceryList.filter((g) => !g.checked).length;
  const grocerySections = useMemo(() => {
    const map = new Map<string, GroceryItem[]>();
    for (const item of groceryList) {
      const sec = item.section || "other";
      const arr = map.get(sec) || [];
      arr.push(item);
      map.set(sec, arr);
    }
    return Array.from(map.entries());
  }, [groceryList]);

  const isFinal = ballot?.status === "finalized";
  const warnings = ballot?.warnings || [];
  const weeklyMembers = ballot?.weekly?.members || {};
  const flexUsed = Number(ballot?.weekly?.flex_used || 0);
  const flexAllowed = Number(ballot?.weekly?.flex_allowed || 2);
  const pinnedCravings = ballot?.cravings || [];

  return (
    <>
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

        {!ballot ? (
          <Card>
            <Text style={styles.emptyText}>
              {loading
                ? "Loading this week's household ballot…"
                : "No ballot loaded yet. Pull down to refresh or check Server Settings."}
            </Text>
          </Card>
        ) : (
          <>
            {/* Weekly Header + Macro Cards + Action Row */}
            <Card style={styles.sectionStack}>
              <View style={styles.weekHead}>
                <Text style={KICKER_TEXT}>Weekly Household Ballot</Text>
                <Text style={[styles.weekTitle, TABULAR_NUMS]}>
                  {fmtWeekRange(ballot.start, ballot.end)}
                </Text>
                <View style={styles.metaRow}>
                  <Badge
                    label={isFinal ? "Finalized" : "Draft"}
                    tone={isFinal ? "pine" : "amber"}
                  />
                  {ballot.shop ? (
                    <Badge label={`Shop ${fmtDateShort(ballot.shop)}`} numeric />
                  ) : null}
                  {warnings.length > 0 ? (
                    <Pressable onPress={() => setWarningsOpen(true)}>
                      <Badge
                        label={`${warnings.length} Note${warnings.length === 1 ? "" : "s"}`}
                        tone="amber"
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {/* Household macro cards — active profile first */}
              <View style={styles.macroGrid}>
                {members.map((m) => {
                  const stats = weeklyMembers[m.id] || {};
                  const isActive = m.id === activeProfileId;
                  const kcalPct = pct(stats.avg_kcal, stats.target_kcal);
                  const proPct = pct(stats.avg_protein, stats.target_protein);
                  const avatarColor = m.avatar_color || COLORS.accent;
                  return (
                    <View
                      key={m.id}
                      style={[styles.macroTile, isActive && styles.macroTileActive]}
                    >
                      <View style={styles.rowBetween}>
                        <View style={styles.macroMemberRow}>
                          <View style={[styles.memberAvatarSm, { backgroundColor: avatarColor }]}>
                            <Text style={styles.memberAvatarSmText}>{memberShortInitial(m)}</Text>
                          </View>
                          <Text style={styles.macroName}>{m.name}</Text>
                        </View>
                        {isActive ? (
                          <Badge label="You" tone="accent" />
                        ) : (
                          <Text style={styles.mutedSm}>Avg / day</Text>
                        )}
                      </View>
                      <View style={styles.macroStatsPair}>
                        <View style={styles.macroStatCol}>
                          <Text style={styles.macroStatLabel}>Calories</Text>
                          <Text style={[styles.macroStatVal, TABULAR_NUMS]}>
                            {fmtInt(stats.avg_kcal)}{" "}
                            <Text style={styles.macroStatSub}>/ {fmtInt(stats.target_kcal)}</Text>
                          </Text>
                          <ProgressBar percent={kcalPct} tone="accent" height={5} />
                        </View>
                        <View style={styles.macroStatCol}>
                          <Text style={styles.macroStatLabel}>Protein</Text>
                          <Text style={[styles.macroStatVal, TABULAR_NUMS]}>
                            {fmtInt(stats.avg_protein)}g{" "}
                            <Text style={styles.macroStatSub}>
                              / {fmtInt(stats.target_protein)}g
                            </Text>
                          </Text>
                          <ProgressBar percent={proPct} tone="pine" height={5} />
                        </View>
                      </View>
                    </View>
                  );
                })}

                {/* 80/20 Flex Tile */}
                <View style={styles.flexTile}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={styles.macroName}>80/20 Flex</Text>
                      <Text style={styles.mutedSm}>Date nights & dining out</Text>
                    </View>
                    <View style={styles.flexRight}>
                      <View style={styles.flexDots}>
                        {Array.from({ length: Math.max(flexAllowed, flexUsed, 2) }, (_, idx) => (
                          <View
                            key={idx}
                            style={[styles.flexDot, idx < flexUsed && styles.flexDotUsed]}
                          />
                        ))}
                      </View>
                      <Badge
                        label={`${flexUsed} / ${flexAllowed}`}
                        tone={flexUsed > flexAllowed ? "danger" : "amber"}
                        numeric
                      />
                    </View>
                  </View>
                </View>
              </View>

              {/* Action Strip */}
              <View style={styles.actionGrid}>
                <Button
                  label={isFinal ? "Rebuild Week" : "Finalize & Build Week"}
                  onPress={() => void handleFinalize()}
                  variant={isFinal ? "pine" : "primary"}
                  loading={finalizing}
                  fullWidth
                />
                <View style={styles.actionRow}>
                  <Button
                    label={`Grocery List (${uncheckedGrocery})`}
                    onPress={() => setGroceryOpen(true)}
                    variant="outline"
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Calendar (.ics)"
                    onPress={() => setCalendarOpen(true)}
                    variant="soft"
                  />
                </View>
                <Button
                  label={redraftArmed ? "Tap Again to Re-draft" : "Re-draft Week"}
                  onPress={() => void handleRedraft()}
                  variant={redraftArmed ? "dangerSoft" : "soft"}
                  loading={redrafting}
                  compact
                />
              </View>
            </Card>

            {/* Craving Search Bar */}
            <Card tight style={styles.sectionStackSm}>
              <Text style={KICKER_TEXT}>Craving Bar</Text>
              <View style={styles.cravingRow}>
                <TextInput
                  value={cravingQuery}
                  onChangeText={setCravingQuery}
                  onSubmitEditing={() => void handleCravingSearch()}
                  returnKeyType="search"
                  placeholder="Tacos, salmon, pad thai…"
                  placeholderTextColor={COLORS.mutedLight}
                  style={styles.searchInput}
                />
                <Button
                  label="Find"
                  onPress={() => void handleCravingSearch()}
                  variant="ink"
                  loading={cravingLoading}
                />
              </View>

              {cravingResults !== null ? (
                cravingResults.length === 0 ? (
                  <View style={styles.adviceBox}>
                    <Text style={styles.adviceText}>
                      No exact recipe match yet — pinned to this week's cravings.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.cravingList}>
                    {cravingResults.slice(0, 5).map((r) => {
                      const chosenSlot = cravingSlots[r.id] || defaultCravingSlot;
                      const protein = r.protein ?? r.protein_g;
                      return (
                        <View key={r.id} style={styles.cravingMatch}>
                          <View style={styles.rowBetween}>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={styles.cravingMatchTitle}>
                                {r.name || r.title || r.id}
                              </Text>
                              <Text style={[styles.mutedSm, TABULAR_NUMS]}>
                                {[
                                  r.kcal ? `${fmtInt(r.kcal)} kcal` : null,
                                  protein ? `${fmtInt(protein)}g P` : null,
                                  r.minutes ? `${fmtInt(r.minutes)}m` : null,
                                  r.cuisine ? cap(r.cuisine) : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </Text>
                            </View>
                            <Button
                              label="View"
                              onPress={() => onOpenRecipe(r.id)}
                              variant="soft"
                              compact
                            />
                          </View>

                          {slotOptions.length > 0 ? (
                            <>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.slotChipRow}
                              >
                                {slotOptions.map((opt) => {
                                  const active = opt.value === chosenSlot;
                                  return (
                                    <Pressable
                                      key={opt.value}
                                      onPress={() =>
                                        setCravingSlots((prev) => ({ ...prev, [r.id]: opt.value }))
                                      }
                                      style={[styles.slotChip, active && styles.slotChipActive]}
                                    >
                                      <Text
                                        style={[
                                          styles.slotChipText,
                                          active && styles.slotChipTextActive,
                                        ]}
                                      >
                                        {opt.label}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                              <Button
                                label="Drop Into Slot"
                                onPress={() => void handleApplyCraving(r.id)}
                                variant="primary"
                                compact
                                loading={applyingCravingId === r.id}
                              />
                            </>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                )
              ) : null}

              {pinnedCravings.length > 0 ? (
                <View style={styles.metaRow}>
                  {pinnedCravings.slice(-6).map((c, idx) => {
                    const who = (c.member && memberNameById.get(c.member)) || cap(c.member || "");
                    return (
                      <Badge
                        key={`${c.text}-${idx}`}
                        label={who ? `${who}: ${c.text}` : c.text}
                      />
                    );
                  })}
                </View>
              ) : null}
            </Card>

            {/* Mon–Sun Day Cards */}
            {(ballot.days || []).map((day) => {
              const isTraining = day.day_type === "training";
              const dayTot = day.totals?.[activeProfileId];
              const dayKcalPct = pct(dayTot?.kcal, dayTot?.target_kcal);
              const wdLower = String(day.weekday || "").toLowerCase();

              return (
                <Card key={day.date} style={styles.dayCard}>
                  <View style={styles.dayHead}>
                    <View style={styles.rowBetween}>
                      <View style={styles.dayTitleRow}>
                        <Text style={styles.dayWeekday}>{cap(day.weekday || day.label)}</Text>
                        <Text style={[styles.dayDate, TABULAR_NUMS]}>
                          {fmtDateShort(day.date)}
                        </Text>
                      </View>
                      <Badge
                        label={isTraining ? "Lift Day · Higher Carbs" : "Rest / Zone 2"}
                        tone={isTraining ? "pine" : "neutral"}
                      />
                    </View>

                    {day.workout?.title ? (
                      <Pressable
                        onPress={() => onJumpToTrainDay(wdLower)}
                        style={styles.workoutLink}
                      >
                        <Text style={styles.workoutLinkText}>
                          Workout: {day.workout.title} →
                        </Text>
                      </Pressable>
                    ) : null}

                    {dayTot && (dayTot.kcal !== undefined || dayTot.protein !== undefined) ? (
                      <View style={styles.dayMacroWrap}>
                        <Text style={[styles.dayMacroText, TABULAR_NUMS]}>
                          <Text style={styles.bold}>{fmtInt(dayTot.kcal)}</Text> /{" "}
                          {fmtInt(dayTot.target_kcal)} kcal ·{" "}
                          <Text style={styles.bold}>{fmtInt(dayTot.protein)}g</Text> /{" "}
                          {fmtInt(dayTot.target_protein)}g P
                        </Text>
                        <ProgressBar percent={dayKcalPct} tone="pine" height={5} />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.mealList}>
                    {(day.meals || []).map((m, idx) => {
                      const slotLabel = MEAL_LABELS[m.meal] || cap(m.meal);
                      const title = m.title || m.out || m.recipe || "Planned meal";
                      const macros = getMealMacrosForProfile(m, activeProfileId);
                      const votes = m.votes || {};
                      const myApproved = isApprovedVote(votes[activeProfileId]);
                      const isVotingThis = votingKey === `${day.date}|${m.meal}`;

                      return (
                        <View
                          key={`${day.date}-${m.meal}`}
                          style={[styles.mealRow, idx > 0 && styles.mealRowBorder]}
                        >
                          <View style={styles.mealTop}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.mealSlotLabel}>{slotLabel}</Text>
                              <Text style={styles.mealTitle}>{title}</Text>
                            </View>
                            <View style={styles.votePills}>
                              {members.map((mem) => {
                                const ok = isApprovedVote(votes[mem.id]);
                                const dotColor = mem.avatar_color || COLORS.accent;
                                return (
                                  <View
                                    key={mem.id}
                                    style={[styles.votePill, ok && styles.votePillApproved]}
                                  >
                                    <View
                                      style={[styles.voteDot, { backgroundColor: dotColor }]}
                                    />
                                    <Text
                                      style={[
                                        styles.votePillText,
                                        ok && styles.votePillTextApproved,
                                      ]}
                                    >
                                      {memberShortInitial(mem)} {ok ? "✓" : "·"}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          </View>

                          <View style={styles.metaRow}>
                            {m.flex || m.kind === "out" || m.out ? (
                              <Badge label="Flex / Out" tone="amber" />
                            ) : m.leftovers || m.kind === "leftovers" ? (
                              <Badge label="Leftovers" />
                            ) : m.autopilot ? (
                              <Badge label="Autopilot" tone="pine" />
                            ) : null}
                            {m.minutes && !m.leftovers && m.kind !== "out" ? (
                              <Badge label={`Cook ${fmtInt(m.minutes)}m`} numeric />
                            ) : null}
                            {m.cuisine ? <Badge label={cap(m.cuisine)} /> : null}
                            {macros && (macros.kcal || macros.protein) ? (
                              <Badge
                                label={`${fmtInt(macros.kcal)} kcal · ${fmtInt(macros.protein)}g P`}
                                numeric
                              />
                            ) : null}
                          </View>

                          {m.why ? <Text style={styles.mealWhy}>{m.why}</Text> : null}

                          <View style={styles.mealActions}>
                            <Button
                              label={myApproved ? "✓ Kept" : "Keep"}
                              onPress={() => void handleKeepVote(day.date, m.meal)}
                              variant={myApproved ? "kept" : "soft"}
                              loading={isVotingThis}
                              compact
                              style={{ flex: 1 }}
                            />
                            <Button
                              label="Swap"
                              onPress={() => handleOpenSwap(day, m)}
                              variant="outline"
                              compact
                              style={{ flex: 1 }}
                            />
                            {m.recipe ? (
                              <Button
                                label="Recipe"
                                onPress={() => onOpenRecipe(m.recipe as string)}
                                variant="soft"
                                compact
                              />
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* Swap Modal */}
      <SheetModal
        visible={Boolean(swapContext)}
        onClose={() => setSwapTarget(null)}
        kicker={
          swapContext
            ? `${cap(swapContext.day.weekday)} · ${
                MEAL_LABELS[swapContext.slot.meal] || cap(swapContext.slot.meal)
              }`
            : undefined
        }
        title={
          swapContext
            ? `Swap ${swapContext.slot.title || swapContext.slot.recipe || "Meal"}`
            : "Swap Meal"
        }
      >
        <View style={styles.swapFlexRow}>
          <TextInput
            value={flexNote}
            onChangeText={setFlexNote}
            placeholder="Flex / date night note (optional)"
            placeholderTextColor={COLORS.mutedLight}
            style={styles.searchInput}
          />
          <Button
            label="Flex / Out"
            onPress={() =>
              void handleCommitSwap(
                { action: "flex", out: flexNote.trim() || "Flex / Date night" },
                "Marked as Flex / Out"
              )
            }
            variant="soft"
            style={{ backgroundColor: COLORS.amberSoft, borderColor: COLORS.amberBorder }}
            textStyle={{ color: COLORS.amber }}
          />
        </View>

        <Button
          label="Use Leftovers Instead"
          onPress={() =>
            void handleCommitSwap(
              { action: "leftovers", leftovers: true },
              "Switched to leftovers"
            )
          }
          variant="soft"
          fullWidth
        />

        <View style={{ gap: 6 }}>
          <Text style={KICKER_TEXT}>Search All Recipes</Text>
          <TextInput
            value={swapSearch}
            onChangeText={setSwapSearch}
            placeholder="Filter by dish, protein, or cuisine…"
            placeholderTextColor={COLORS.mutedLight}
            style={styles.searchInput}
          />
        </View>

        <View style={{ gap: SPACING.sm }}>
          {swapOptions.heading ? <Text style={KICKER_TEXT}>{swapOptions.heading}</Text> : null}
          {swapOptions.items.length === 0 ? (
            <Text style={styles.emptyText}>
              {swapSearch.trim()
                ? `No recipes match "${swapSearch.trim()}".`
                : "Loading recipe options…"}
            </Text>
          ) : (
            swapOptions.items.map((r) => {
              const proteinVal = r.protein_g ?? r.protein;
              const pShare =
                r.pantry_share != null
                  ? Math.round(Number(r.pantry_share) * (Number(r.pantry_share) <= 1 ? 100 : 1))
                  : null;
              return (
                <Pressable
                  key={r.id}
                  onPress={() =>
                    void handleCommitSwap({ action: "swap", recipe: r.id }, "Swapped meal")
                  }
                  style={({ pressed }) => [styles.swapOption, pressed && { opacity: 0.78 }]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.swapOptionName}>{r.name || r.id}</Text>
                    {r.minutes ? <Badge label={`${fmtInt(r.minutes)}m`} numeric /> : null}
                  </View>
                  <View style={styles.metaRow}>
                    {proteinVal != null ? (
                      <Badge label={`${fmtInt(proteinVal)}g P`} tone="accent" numeric />
                    ) : null}
                    {r.kcal != null ? <Badge label={`${fmtInt(r.kcal)} kcal`} numeric /> : null}
                    {r.cuisine ? <Badge label={cap(r.cuisine)} /> : null}
                    {pShare !== null ? (
                      <Badge label={`${pShare}% in house`} tone="pine" numeric />
                    ) : null}
                  </View>
                  {swapOptions.isAlt && r.why ? (
                    <Text style={styles.mutedSm}>{r.why}</Text>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>
      </SheetModal>

      {/* Grocery List Modal */}
      <SheetModal
        visible={groceryOpen}
        onClose={() => setGroceryOpen(false)}
        kicker={ballot ? fmtWeekRange(ballot.start, ballot.end) : "Grocery List"}
        title="Grocery List"
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.mutedSm, TABULAR_NUMS]}>
            <Text style={styles.bold}>{groceryList.length - uncheckedGrocery}</Text> of{" "}
            {groceryList.length} checked off
          </Text>
          <Button
            label="Copy Remaining"
            onPress={() => void handleCopyRemainingGrocery()}
            variant="soft"
            compact
          />
        </View>

        {groceryList.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>
              Everything for this week is already in the house!
            </Text>
          </Card>
        ) : (
          grocerySections.map(([section, items]) => (
            <View key={section} style={{ gap: 6 }}>
              <Text style={KICKER_TEXT}>{section.replace(/[-_]/g, " ")}</Text>
              <Card tight style={{ gap: 2 }}>
                {items.map((g, idx) => {
                  const key = g.item || g.name || g.text || String(idx);
                  const checked = Boolean(g.checked);
                  return (
                    <Pressable
                      key={key}
                      onPress={() => void handleGroceryToggle(key, !checked)}
                      style={[styles.groceryRow, idx > 0 && styles.groceryRowBorder]}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <Text style={styles.checkmark}>✓</Text> : null}
                      </View>
                      <Text style={[styles.groceryText, checked && styles.groceryTextChecked]}>
                        {g.text || g.name || g.item}
                      </Text>
                    </Pressable>
                  );
                })}
              </Card>
            </View>
          ))
        )}
      </SheetModal>

      {/* Calendar (.ics) Modal */}
      <SheetModal
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        kicker="Household Calendar"
        title="Subscribe (.ics)"
      >
        <Text style={styles.calIntro}>
          Subscribe once in Apple Calendar over Tailnet — workouts, dinners, thaw reminders, and
          shopping trips stay in sync automatically.
        </Text>
        <Card tight style={{ gap: 6 }}>
          <Text style={KICKER_TEXT}>Live Subscription URL</Text>
          <Text style={styles.calUrl} selectable>
            {calendarHttpUrl}
          </Text>
        </Card>
        <Button
          label="Copy Subscribe URL"
          onPress={async () => {
            await Clipboard.setStringAsync(calendarHttpUrl);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onToast("Calendar URL copied");
          }}
          variant="primary"
          fullWidth
        />
        <Button
          label="Open in Apple Calendar"
          onPress={async () => {
            try {
              await Linking.openURL(calendarWebcalUrl);
            } catch {
              onToast("Could not open Calendar — copy the URL instead", true);
            }
          }}
          variant="pine"
          fullWidth
        />
      </SheetModal>

      {/* Warnings Modal */}
      <SheetModal
        visible={warningsOpen}
        onClose={() => setWarningsOpen(false)}
        kicker="Plan Checks"
        title="Ballot Notes"
      >
        {warnings.map((w, idx) => {
          const where = typeof w === "string" ? "Note" : w.where || w.rule || "Note";
          const msg = typeof w === "string" ? w : w.message || "";
          return (
            <View key={idx} style={styles.adviceBox}>
              <Text style={styles.adviceText}>
                <Text style={styles.bold}>{where}: </Text>
                {msg}
              </Text>
            </View>
          );
        })}
      </SheetModal>
    </>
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
  weekHead: { gap: 4 },
  weekTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  macroGrid: {
    gap: SPACING.sm,
  },
  macroTile: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  macroTileActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: "#fdf9f6",
  },
  macroName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  macroMemberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  memberAvatarSm: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarSmText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },
  macroStatsPair: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  macroStatCol: {
    flex: 1,
    gap: 4,
  },
  macroStatLabel: {
    fontSize: 11.5,
    color: COLORS.muted,
    fontWeight: "600",
  },
  macroStatVal: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  macroStatSub: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.muted,
  },
  flexTile: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  flexRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  flexDots: {
    flexDirection: "row",
    gap: 6,
  },
  flexDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  flexDotUsed: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  actionGrid: {
    gap: SPACING.sm,
  },
  actionRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  cravingRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  cravingList: {
    gap: SPACING.sm,
  },
  cravingMatch: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cravingMatchTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  slotChipRow: {
    gap: 6,
    paddingVertical: 2,
  },
  slotChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  slotChipActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  slotChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.ink,
  },
  slotChipTextActive: {
    color: COLORS.white,
  },
  dayCard: {
    padding: 0,
    overflow: "hidden",
  },
  dayHead: {
    padding: SPACING.lg,
    backgroundColor: "#faf8f4",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.sm,
  },
  dayTitleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  dayWeekday: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
  },
  dayDate: {
    fontSize: 14,
    color: COLORS.muted,
    fontWeight: "500",
  },
  workoutLink: {
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  workoutLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.pine,
  },
  dayMacroWrap: {
    gap: 5,
  },
  dayMacroText: {
    fontSize: 12.5,
    color: COLORS.muted,
  },
  mealList: {
    paddingHorizontal: SPACING.lg,
  },
  mealRow: {
    paddingVertical: SPACING.md + 2,
    gap: SPACING.sm,
  },
  mealRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  mealTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  mealSlotLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: COLORS.muted,
  },
  mealTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  votePills: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 4,
  },
  votePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  voteDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  votePillApproved: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
  },
  votePillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.muted,
  },
  votePillTextApproved: {
    color: COLORS.pine,
  },
  mealWhy: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.muted,
  },
  mealActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 2,
  },
  swapFlexRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  swapOption: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 6,
  },
  swapOptionName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
    flex: 1,
  },
  groceryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  groceryRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },
  checkboxChecked: {
    backgroundColor: COLORS.pine,
    borderColor: COLORS.pine,
  },
  checkmark: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  groceryText: {
    flex: 1,
    fontSize: 15,
    color: COLORS.ink,
  },
  groceryTextChecked: {
    color: COLORS.mutedLight,
    textDecorationLine: "line-through",
  },
  calIntro: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.muted,
  },
  calUrl: {
    fontSize: 13.5,
    color: COLORS.ink,
    fontWeight: "500",
  },
  adviceBox: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  adviceText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  mutedSm: {
    fontSize: 12.5,
    color: COLORS.muted,
  },
  bold: {
    fontWeight: "700",
    color: COLORS.ink,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: SPACING.lg,
  },
});
