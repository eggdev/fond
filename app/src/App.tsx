import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { createBlueprintApi, getDefaultApiOrigin } from "./api";
import { PlayerModal } from "./components/PlayerModal";
import { RecipeModal } from "./components/RecipeModal";
import { SettingsModal } from "./components/SettingsModal";
import { FondMark, TabIcon } from "./components/TabIcon";
import { KitchenScreen } from "./screens/KitchenScreen";
import { MealsScreen } from "./screens/MealsScreen";
import { TodayScreen } from "./screens/TodayScreen";
import { TrainScreen } from "./screens/TrainScreen";
import {
  loadStoredApiOrigin,
  loadStoredVoter,
  saveStoredApiOrigin,
  saveStoredVoter,
} from "./storage";
import { COLORS, RADII, SPACING, TABULAR_NUMS } from "./theme";
import type {
  Ballot,
  BlueprintSummary,
  PantrySnapshot,
  ProgramPayload,
  Recipe,
  TabId,
  VoterId,
} from "./types";
import { getMembers, getWeekdayFromIso } from "./utils";

void SplashScreen.preventAutoHideAsync().catch(() => {});

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "meals", label: "Meals" },
  { id: "today", label: "Today" },
  { id: "train", label: "Train" },
  { id: "kitchen", label: "Kitchen" },
];

type ServerStatus = "unknown" | "online" | "offline";

function FondShell() {
  const insets = useSafeAreaInsets();

  const [booted, setBooted] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("meals");
  const [activeVoter, setActiveVoter] = useState<VoterId>("brendan");
  const [customOrigin, setCustomOrigin] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("unknown");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Domain state
  const [blueprint, setBlueprint] = useState<BlueprintSummary | null>(null);
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const [program, setProgram] = useState<ProgramPayload | null>(null);
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [pantry, setPantry] = useState<PantrySnapshot | null>(null);
  const [selectedTrainDay, setSelectedTrainDay] = useState<string | null>(null);

  // Loading & error state per tab
  const [loadingMeals, setLoadingMeals] = useState(false);
  const [loadingToday, setLoadingToday] = useState(false);
  const [loadingTrain, setLoadingTrain] = useState(false);
  const [loadingKitchen, setLoadingKitchen] = useState(false);
  const [mealsError, setMealsError] = useState<string | null>(null);
  const [todayError, setTodayError] = useState<string | null>(null);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [kitchenError, setKitchenError] = useState<string | null>(null);

  // Shared Recipe & Player modals
  const [recipeModalId, setRecipeModalId] = useState<string | null>(null);
  const [recipeModalLoading, setRecipeModalLoading] = useState(false);
  const [playerState, setPlayerState] = useState<{
    dayId: string;
    title: string;
    pelotonMode: boolean;
  } | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const defaultOrigin = useMemo(() => getDefaultApiOrigin(), []);
  const apiOrigin = customOrigin || defaultOrigin;
  const api = useMemo(() => createBlueprintApi(apiOrigin), [apiOrigin]);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(
      () => setToast(null),
      isError ? 3600 : 2300
    );
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load persisted preferences once on mount
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [storedVoter, storedOrigin] = await Promise.all([
        loadStoredVoter(),
        loadStoredApiOrigin(),
      ]);
      if (cancelled) return;
      setActiveVoter(storedVoter);
      setCustomOrigin(storedOrigin);
      setBooted(true);
      void SplashScreen.hideAsync().catch(() => {});
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchBlueprint = useCallback(
    async (silent = false) => {
      setLoadingToday(true);
      try {
        const data = await api.getBlueprint();
        setBlueprint(data);
        setTodayError(null);
        setServerStatus("online");
        return data;
      } catch (err) {
        setServerStatus("offline");
        if (!silent) {
          setTodayError(err instanceof Error ? err.message : "Could not load Blueprint");
        }
        return null;
      } finally {
        setLoadingToday(false);
      }
    },
    [api]
  );

  const fetchBallot = useCallback(async () => {
    setLoadingMeals(true);
    try {
      const data = await api.getBallot();
      setBallot(data);
      setMealsError(null);
      setServerStatus("online");
      return data;
    } catch (err) {
      setServerStatus("offline");
      setMealsError(err instanceof Error ? err.message : "Could not load weekly ballot");
      return null;
    } finally {
      setLoadingMeals(false);
    }
  }, [api]);

  const fetchProgram = useCallback(async () => {
    setLoadingTrain(true);
    try {
      const data = await api.getProgram();
      setProgram(data);
      setTrainError(null);
      setServerStatus("online");
      setSelectedTrainDay((prev) => {
        if (prev || !data.days?.length) return prev;
        const todayWd = getWeekdayFromIso(blueprint?.today);
        const match = data.days.find((d) => d.weekday.toLowerCase() === todayWd);
        return (match || data.days[0]).weekday.toLowerCase();
      });
      return data;
    } catch (err) {
      setServerStatus("offline");
      setTrainError(err instanceof Error ? err.message : "Could not load training program");
      return null;
    } finally {
      setLoadingTrain(false);
    }
  }, [api, blueprint?.today]);

  const fetchRecipes = useCallback(
    async (force = false): Promise<Recipe[]> => {
      if (recipes && !force) return recipes;
      try {
        const list = await api.getRecipes();
        setRecipes(list);
        setKitchenError(null);
        setServerStatus("online");
        return list;
      } catch (err) {
        setServerStatus("offline");
        setKitchenError(err instanceof Error ? err.message : "Could not load recipes");
        return [];
      }
    },
    [api, recipes]
  );

  const fetchPantry = useCallback(async () => {
    try {
      const snap = await api.getPantry();
      setPantry(snap);
      setKitchenError(null);
      setServerStatus("online");
      return snap;
    } catch (err) {
      setServerStatus("offline");
      setKitchenError(err instanceof Error ? err.message : "Could not load pantry");
      return null;
    }
  }, [api]);

  const fetchKitchen = useCallback(async () => {
    setLoadingKitchen(true);
    try {
      await Promise.all([fetchRecipes(true), fetchPantry()]);
    } finally {
      setLoadingKitchen(false);
    }
  }, [fetchRecipes, fetchPantry]);

  // Initial load after hydration (and whenever apiOrigin changes)
  useEffect(() => {
    if (!booted) return;
    setBallot(null);
    setBlueprint(null);
    setProgram(null);
    setRecipes(null);
    setPantry(null);
    setMealsError(null);
    setTodayError(null);
    setTrainError(null);
    setKitchenError(null);
    setServerStatus("unknown");

    void fetchBallot();
    void fetchBlueprint(true);
  }, [booted, apiOrigin, fetchBallot, fetchBlueprint]);

  // Lazy load on tab switch
  const handleSelectTab = (tab: TabId) => {
    if (tab !== activeTab) {
      void Haptics.selectionAsync();
      setActiveTab(tab);
    }
    if (tab === "meals" && !ballot) {
      void fetchBallot();
    } else if (tab === "today") {
      void fetchBlueprint();
    } else if (tab === "train" && !program) {
      void fetchProgram();
    } else if (tab === "kitchen") {
      if (!recipes || !pantry) {
        void fetchKitchen();
      }
    }
  };

  const handleSelectVoter = (voter: VoterId) => {
    if (voter === activeVoter) return;
    void Haptics.selectionAsync();
    setActiveVoter(voter);
    void saveStoredVoter(voter);
    const members = getMembers(ballot, blueprint);
    const name = members.find((m) => m.id === voter)?.name || voter;
    showToast(`Voting as ${name}`);
  };

  const handleOpenRecipe = async (recipeId: string) => {
    setRecipeModalId(recipeId);
    if (!recipes) {
      setRecipeModalLoading(true);
      await fetchRecipes(true);
      setRecipeModalLoading(false);
    }
  };

  const handleAddRecipeToBallot = async (recipeId: string, date: string, meal: string) => {
    if (!ballot) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const updated = await api.voteBallot(ballot.start, {
        date,
        meal,
        member: activeVoter,
        action: "swap",
        recipe: recipeId,
      });
      setBallot(updated);
      showToast("Added recipe to ballot");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add recipe", true);
    }
  };

  const handleJumpToTrainDay = (weekday: string) => {
    setSelectedTrainDay(weekday);
    setActiveTab("train");
    if (!program) {
      void fetchProgram();
    }
  };

  const handleSaveOrigin = async (nextOrigin: string | null) => {
    await saveStoredApiOrigin(nextOrigin);
    setCustomOrigin(nextOrigin);
    showToast(nextOrigin ? "Server URL updated" : "Reset to default server");
  };

  const activeRecipe = useMemo(() => {
    if (!recipeModalId || !recipes) return null;
    return recipes.find((r) => r.id === recipeModalId) || null;
  }, [recipeModalId, recipes]);

  const members = useMemo(() => getMembers(ballot, blueprint), [ballot, blueprint]);
  const totalDays =
    blueprint?.config?.duration_days ||
    (blueprint ? blueprint.day_number + (blueprint.days_remaining || 0) : 90) ||
    90;
  const dayPillText = blueprint?.day_number
    ? `Day ${blueprint.day_number} / ${totalDays}`
    : "Blueprint";

  const statusDotColor =
    serverStatus === "online"
      ? COLORS.pine
      : serverStatus === "offline"
      ? COLORS.danger
      : COLORS.amber;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <Pressable
          onPress={() => setSettingsOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open server settings"
          style={({ pressed }) => [styles.brandPress, pressed && { opacity: 0.72 }]}
        >
          <FondMark size={30} />
          <View>
            <View style={styles.brandTitleRow}>
              <Text style={styles.brandName}>Fond</Text>
              <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
            </View>
            <Text style={[styles.daySub, TABULAR_NUMS]}>{dayPillText}</Text>
          </View>
        </Pressable>

        {/* Segmented Brendan | Wife Switcher */}
        <View style={styles.voterSwitch} accessibilityRole="radiogroup">
          {members.slice(0, 2).map((m) => {
            const id = (m.id === "wife" ? "wife" : "brendan") as VoterId;
            const active = activeVoter === id;
            return (
              <Pressable
                key={m.id}
                onPress={() => handleSelectVoter(id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.voterBtn, active && styles.voterBtnActive]}
              >
                <Text style={[styles.voterText, active && styles.voterTextActive]}>
                  {m.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === "meals" ? (
          <MealsScreen
            api={api}
            apiOrigin={apiOrigin}
            ballot={ballot}
            blueprint={blueprint}
            recipes={recipes}
            activeVoter={activeVoter}
            loading={loadingMeals}
            error={mealsError}
            onBallotChange={setBallot}
            onRefresh={async () => {
              await Promise.all([fetchBallot(), fetchBlueprint(true)]);
            }}
            onEnsureRecipes={() => fetchRecipes(false)}
            onOpenRecipe={(id) => void handleOpenRecipe(id)}
            onJumpToTrainDay={handleJumpToTrainDay}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={showToast}
          />
        ) : activeTab === "today" ? (
          <TodayScreen
            api={api}
            blueprint={blueprint}
            loading={loadingToday}
            error={todayError}
            onBlueprintChange={setBlueprint}
            onRefresh={async () => {
              await fetchBlueprint();
            }}
            onJumpToTrainDay={handleJumpToTrainDay}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={showToast}
          />
        ) : activeTab === "train" ? (
          <TrainScreen
            api={api}
            program={program}
            selectedWeekday={selectedTrainDay}
            loading={loadingTrain}
            error={trainError}
            onSelectWeekday={setSelectedTrainDay}
            onProgramChange={setProgram}
            onRefresh={async () => {
              await fetchProgram();
            }}
            onOpenPlayer={(dayId, title, pelotonMode) =>
              setPlayerState({ dayId, title, pelotonMode })
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={showToast}
          />
        ) : (
          <KitchenScreen
            api={api}
            recipes={recipes}
            pantry={pantry}
            loading={loadingKitchen}
            error={kitchenError}
            onPantryChange={setPantry}
            onRefresh={fetchKitchen}
            onOpenRecipe={(id) => void handleOpenRecipe(id)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={showToast}
          />
        )}
      </View>

      {/* Toast */}
      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            { bottom: Math.max(insets.bottom, 12) + 72 },
          ]}
        >
          <View style={[styles.toastPill, toast.isError && styles.toastPillError]}>
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        </View>
      ) : null}

      {/* Bottom Tab Bar */}
      <View
        style={[
          styles.tabBar,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => handleSelectTab(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.72 }]}
            >
              <TabIcon tab={t.id} active={active} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Modals */}
      <RecipeModal
        visible={Boolean(recipeModalId)}
        recipe={activeRecipe}
        loading={recipeModalLoading}
        ballot={ballot}
        onClose={() => setRecipeModalId(null)}
        onAddToBallot={handleAddRecipeToBallot}
      />

      <PlayerModal
        visible={Boolean(playerState)}
        apiOrigin={apiOrigin}
        dayId={playerState?.dayId || null}
        title={playerState?.title}
        initialPelotonMode={Boolean(playerState?.pelotonMode)}
        onClose={() => setPlayerState(null)}
      />

      <SettingsModal
        visible={settingsOpen}
        currentOrigin={apiOrigin}
        isCustomOrigin={Boolean(customOrigin)}
        onClose={() => setSettingsOpen(false)}
        onSaveOrigin={handleSaveOrigin}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <FondShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingBottom: 10,
    backgroundColor: COLORS.bg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.md,
  },
  brandPress: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandName: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  daySub: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  voterSwitch: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  voterBtn: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  voterBtnActive: {
    backgroundColor: COLORS.ink,
  },
  voterText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  voterTextActive: {
    color: COLORS.white,
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  tabLabelActive: {
    color: COLORS.accent,
    fontWeight: "700",
  },
  toastWrap: {
    position: "absolute",
    left: SPACING.lg,
    right: SPACING.lg,
    alignItems: "center",
  },
  toastPill: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  toastPillError: {
    backgroundColor: COLORS.danger,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: "600",
    textAlign: "center",
  },
});
