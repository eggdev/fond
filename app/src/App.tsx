import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { createBlueprintApi, getDefaultApiOrigin } from "./api";
import { PlayerModal } from "./components/PlayerModal";
import { ProfileModal } from "./components/ProfileModal";
import { ProfilePickerScreen } from "./components/ProfilePickerScreen";
import { RecipeModal } from "./components/RecipeModal";
import { SettingsModal } from "./components/SettingsModal";
import { FondMark, TabIcon } from "./components/TabIcon";
import { KitchenScreen } from "./screens/KitchenScreen";
import { MealsScreen } from "./screens/MealsScreen";
import { TodayScreen } from "./screens/TodayScreen";
import { TrainScreen } from "./screens/TrainScreen";
import {
  loadStoredApiOrigin,
  loadStoredProfileId,
  saveStoredApiOrigin,
  saveStoredProfileId,
} from "./storage";
import { COLORS, RADII, SPACING, TABULAR_NUMS } from "./theme";
import type {
  Ballot,
  BlueprintSummary,
  PantrySnapshot,
  Profile,
  ProfileId,
  ProgramMeta,
  ProgramPayload,
  Recipe,
  TabId,
} from "./types";
import { cap, getProfileInitials, getWeekdayFromIso } from "./utils";

void SplashScreen.preventAutoHideAsync().catch(() => {});

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "meals", label: "Meals" },
  { id: "today", label: "Today" },
  { id: "train", label: "Train" },
  { id: "kitchen", label: "Kitchen" },
];

type ServerStatus = "unknown" | "online" | "offline";

function makeFallbackProfile(profileId: ProfileId): Profile {
  const displayName = cap(profileId);
  return {
    id: profileId,
    name: displayName,
    role: "member",
    avatar_color: COLORS.accent,
    initials: getProfileInitials(displayName),
    setup_complete: true,
    blueprint: {
      start_date: "",
      duration_days: 90,
      phase: "cut",
      goals: {
        deficit_kcal_range: [400, 600],
        weekly_loss_pct_range: [0.5, 1.0],
        protein_g_per_lb: 1.0,
        lifts_per_week: 4,
        zone2_per_week: 2,
        steps_daily: 9000,
        steps_stretch: 11000,
        sleep_hours_range: [7, 9],
        creatine_g: 5,
      },
    },
    nutrition: {
      targets: { kcal: 2000, protein: 150 },
      portion: 1,
      avoid: [],
      allergies: [],
      training_days: [],
    },
    fitness: {
      program_id: "",
      training_days: [],
      zone2_days: [],
    },
  };
}

function FondShell() {
  const insets = useSafeAreaInsets();

  const [booted, setBooted] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("meals");
  const [activeProfileId, setActiveProfileId] = useState<ProfileId | null>(null);
  const [customOrigin, setCustomOrigin] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("unknown");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Profiles & programs state
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [programs, setPrograms] = useState<ProgramMeta[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [profilesError, setProfilesError] = useState<string | null>(null);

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
  const settingsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeProfileIdRef = useRef<ProfileId | null>(null);
  activeProfileIdRef.current = activeProfileId;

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
      if (settingsTimerRef.current) clearTimeout(settingsTimerRef.current);
    };
  }, []);

  // Load persisted preferences once on mount
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [storedProfileId, storedOrigin] = await Promise.all([
        loadStoredProfileId(),
        loadStoredApiOrigin(),
      ]);
      if (cancelled) return;
      setActiveProfileId(storedProfileId);
      setCustomOrigin(storedOrigin);
      setBooted(true);
      void SplashScreen.hideAsync().catch(() => {});
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const data = await api.getProfiles();
      const nextProfiles = Array.isArray(data.profiles) ? data.profiles : [];
      const nextPrograms = Array.isArray(data.programs) ? data.programs : [];
      setProfiles(nextProfiles);
      setPrograms(nextPrograms);
      setProfilesError(null);
      setServerStatus("online");

      // If persisted profile no longer exists on server, return to Profile Picker
      const currentId = activeProfileIdRef.current;
      if (currentId && nextProfiles.length > 0 && !nextProfiles.some((p) => p.id === currentId)) {
        setActiveProfileId(null);
        void saveStoredProfileId(null);
      }

      return data;
    } catch (err) {
      setServerStatus("offline");
      setProfilesError(err instanceof Error ? err.message : "Could not load profiles");
      return null;
    } finally {
      setLoadingProfiles(false);
    }
  }, [api]);

  const fetchBlueprint = useCallback(
    async (profileId: ProfileId, silent = false) => {
      setLoadingToday(true);
      try {
        const data = await api.getBlueprint(profileId);
        if (activeProfileIdRef.current !== profileId) return null;
        setBlueprint(data);
        setTodayError(null);
        setServerStatus("online");
        return data;
      } catch (err) {
        if (activeProfileIdRef.current !== profileId) return null;
        setServerStatus("offline");
        if (!silent) {
          setTodayError(err instanceof Error ? err.message : "Could not load Blueprint");
        }
        return null;
      } finally {
        if (activeProfileIdRef.current === profileId) {
          setLoadingToday(false);
        }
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

  const fetchProgram = useCallback(
    async (profileId: ProfileId) => {
      setLoadingTrain(true);
      try {
        const data = await api.getProgram(profileId);
        if (activeProfileIdRef.current !== profileId) return null;
        setProgram(data);
        setTrainError(null);
        setServerStatus("online");
        setSelectedTrainDay((prev) => {
          if (
            prev &&
            data.days?.some((d) => d.weekday.toLowerCase() === prev.toLowerCase())
          ) {
            return prev;
          }
          if (!data.days?.length) return null;
          const todayWd = getWeekdayFromIso(blueprint?.today);
          const match = data.days.find((d) => d.weekday.toLowerCase() === todayWd);
          return (match || data.days[0]).weekday.toLowerCase();
        });
        return data;
      } catch (err) {
        if (activeProfileIdRef.current !== profileId) return null;
        setServerStatus("offline");
        setTrainError(err instanceof Error ? err.message : "Could not load training program");
        return null;
      } finally {
        if (activeProfileIdRef.current === profileId) {
          setLoadingTrain(false);
        }
      }
    },
    [api, blueprint?.today]
  );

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
    setProfiles([]);
    setPrograms([]);
    setProfilesError(null);
    setBallot(null);
    setBlueprint(null);
    setProgram(null);
    setRecipes(null);
    setPantry(null);
    setSelectedTrainDay(null);
    setMealsError(null);
    setTodayError(null);
    setTrainError(null);
    setKitchenError(null);
    setServerStatus("unknown");

    void fetchProfiles();
    void fetchBallot();
  }, [booted, apiOrigin, fetchProfiles, fetchBallot]);

  // Re-fetch personal Blueprint & Program whenever activeProfileId or apiOrigin changes
  useEffect(() => {
    if (!booted || !activeProfileId) return;
    setBlueprint(null);
    setProgram(null);
    setSelectedTrainDay(null);
    setTodayError(null);
    setTrainError(null);

    void fetchBlueprint(activeProfileId, true);
    void fetchProgram(activeProfileId);
  }, [booted, apiOrigin, activeProfileId, fetchBlueprint, fetchProgram]);

  const activeProfile = useMemo<Profile | null>(() => {
    if (!activeProfileId) return null;
    const found = profiles.find((p) => p.id === activeProfileId);
    if (found) return found;
    return makeFallbackProfile(activeProfileId);
  }, [activeProfileId, profiles]);

  // Lazy load on tab switch
  const handleSelectTab = (tab: TabId) => {
    if (tab !== activeTab) {
      void Haptics.selectionAsync();
      setActiveTab(tab);
    }
    if (tab === "meals" && !ballot) {
      void fetchBallot();
    } else if (tab === "today" && activeProfileId) {
      void fetchBlueprint(activeProfileId);
    } else if (tab === "train" && !program && activeProfileId) {
      void fetchProgram(activeProfileId);
    } else if (tab === "kitchen") {
      if (!recipes || !pantry) {
        void fetchKitchen();
      }
    }
  };

  const handleSelectProfileFromPicker = (profile: Profile) => {
    setActiveProfileId(profile.id);
    void saveStoredProfileId(profile.id);
    if (!profile.setup_complete) {
      setProfileModalOpen(true);
    } else {
      showToast(`Signed in as ${profile.name}`);
    }
  };

  const handleSwitchProfile = (profileId: ProfileId) => {
    if (profileId === activeProfileId) return;
    setActiveProfileId(profileId);
    void saveStoredProfileId(profileId);
    const target = profiles.find((p) => p.id === profileId);
    if (target && !target.setup_complete) {
      setProfileModalOpen(true);
    }
    showToast(`Switched to ${target?.name || cap(profileId)}`);
  };

  const handleProfileSaved = async (updated: Profile, allProfiles: Profile[]) => {
    setProfiles(allProfiles);
    showToast("Profile updated");
    await Promise.all([
      fetchBlueprint(updated.id, true),
      fetchProgram(updated.id),
      fetchBallot(),
    ]);
  };

  const handleProfileCreated = (
    created: Profile,
    allProfiles: Profile[],
    switchImmediately = true
  ) => {
    setProfiles(allProfiles);
    void fetchBallot();
    if (switchImmediately) {
      setActiveProfileId(created.id);
      void saveStoredProfileId(created.id);
      showToast(`Welcome, ${created.name}!`);
    } else {
      showToast(`Added ${created.name} to household`);
    }
  };

  const handleProfileDeleted = (deletedId: ProfileId, remainingProfiles: Profile[]) => {
    setProfiles(remainingProfiles);
    void fetchBallot();
    if (deletedId === activeProfileId) {
      const nextId = remainingProfiles[0]?.id ?? null;
      setActiveProfileId(nextId);
      void saveStoredProfileId(nextId);
    }
  };

  const handleOpenSettingsFromProfile = () => {
    setProfileModalOpen(false);
    if (settingsTimerRef.current) clearTimeout(settingsTimerRef.current);
    settingsTimerRef.current = setTimeout(() => {
      setSettingsOpen(true);
    }, 220);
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
    if (!ballot || !activeProfileId) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const updated = await api.voteBallot(ballot.start, {
        date,
        meal,
        member: activeProfileId,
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
    if (!program && activeProfileId) {
      void fetchProgram(activeProfileId);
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

  const totalDays =
    blueprint?.config?.duration_days ||
    activeProfile?.blueprint?.duration_days ||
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

  if (!booted) {
    return <View style={styles.root} />;
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {!activeProfile ? (
        <ProfilePickerScreen
          api={api}
          profiles={profiles}
          programs={programs}
          loading={loadingProfiles}
          error={profilesError}
          apiOrigin={apiOrigin}
          serverStatus={serverStatus}
          onSelectProfile={handleSelectProfileFromPicker}
          onProfileCreated={(created, all) => handleProfileCreated(created, all, true)}
          onRefresh={async () => {
            await fetchProfiles();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onToast={showToast}
        />
      ) : (
        <>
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

            {/* Personal Profile Avatar Pill */}
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setProfileModalOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open profile settings for ${activeProfile.name}`}
              style={({ pressed }) => [
                styles.profilePill,
                pressed && { opacity: 0.78 },
              ]}
            >
              <View
                style={[
                  styles.profilePillAvatar,
                  { backgroundColor: activeProfile.avatar_color || COLORS.accent },
                ]}
              >
                <Text style={styles.profilePillInitials}>
                  {getProfileInitials(activeProfile.name, activeProfile.initials)}
                </Text>
              </View>
              <Text style={styles.profilePillName} numberOfLines={1}>
                {activeProfile.name}
              </Text>
              {!activeProfile.setup_complete ? (
                <View style={styles.setupDot} />
              ) : null}
            </Pressable>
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
                profiles={profiles}
                activeProfile={activeProfile}
                loading={loadingMeals}
                error={mealsError}
                onBallotChange={setBallot}
                onRefresh={async () => {
                  await Promise.all([
                    fetchBallot(),
                    fetchProfiles(),
                    fetchBlueprint(activeProfile.id, true),
                  ]);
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
                activeProfile={activeProfile}
                blueprint={blueprint}
                loading={loadingToday}
                error={todayError}
                onBlueprintChange={setBlueprint}
                onRefresh={async () => {
                  await fetchBlueprint(activeProfile.id);
                }}
                onJumpToTrainDay={handleJumpToTrainDay}
                onOpenSettings={() => setSettingsOpen(true)}
                onToast={showToast}
              />
            ) : activeTab === "train" ? (
              <TrainScreen
                api={api}
                activeProfile={activeProfile}
                programs={programs}
                program={program}
                selectedWeekday={selectedTrainDay}
                loading={loadingTrain}
                error={trainError}
                onSelectWeekday={setSelectedTrainDay}
                onProgramChange={setProgram}
                onRefresh={async () => {
                  await fetchProgram(activeProfile.id);
                }}
                onOpenPlayer={(dayId, title, pelotonMode) =>
                  setPlayerState({ dayId, title, pelotonMode })
                }
                onOpenProfile={() => setProfileModalOpen(true)}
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

          {/* Modals for signed-in shell */}
          <ProfileModal
            visible={profileModalOpen}
            api={api}
            activeProfile={activeProfile}
            profiles={profiles}
            programs={programs}
            onClose={() => setProfileModalOpen(false)}
            onProfileSaved={handleProfileSaved}
            onSwitchProfile={handleSwitchProfile}
            onProfileCreated={handleProfileCreated}
            onProfileDeleted={handleProfileDeleted}
            onOpenPicker={() => {
              setActiveProfileId(null);
              void saveStoredProfileId(null);
            }}
            onOpenSettings={handleOpenSettingsFromProfile}
            onToast={showToast}
          />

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
            profileId={activeProfile.id}
            programId={program?.program_id || activeProfile.fitness?.program_id || null}
            title={playerState?.title}
            initialPelotonMode={Boolean(playerState?.pelotonMode)}
            onClose={() => setPlayerState(null)}
          />
        </>
      )}

      {/* Toast */}
      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            {
              bottom: activeProfile
                ? Math.max(insets.bottom, 12) + 72
                : Math.max(insets.bottom, 16) + 16,
            },
          ]}
        >
          <View style={[styles.toastPill, toast.isError && styles.toastPillError]}>
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        </View>
      ) : null}

      {/* Settings Modal (accessible from both Picker and Main Shell) */}
      <SettingsModal
        visible={settingsOpen}
        currentOrigin={apiOrigin}
        isCustomOrigin={Boolean(customOrigin)}
        serverStatus={serverStatus}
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
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    gap: 8,
    maxWidth: 170,
  },
  profilePillAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  profilePillInitials: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  profilePillName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.ink,
    flexShrink: 1,
  },
  setupDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.amber,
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
