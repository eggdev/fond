import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import type { BlueprintApiClient } from "../api";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { Profile, ProfilePhase, ProgramMeta } from "../types";
import {
  AVATAR_COLORS,
  fmtInt,
  getProfileInitials,
  getProgramName,
  PHASE_OPTIONS,
  PORTION_PRESETS,
} from "../utils";
import { Badge, Button, Card } from "./Primitives";
import { FondMark } from "./TabIcon";

export function ProfilePickerScreen({
  api,
  profiles,
  programs,
  loading,
  error,
  apiOrigin,
  serverStatus,
  onSelectProfile,
  onProfileCreated,
  onRefresh,
  onOpenSettings,
  onToast,
}: {
  api: BlueprintApiClient;
  profiles: Profile[];
  programs: ProgramMeta[];
  loading: boolean;
  error: string | null;
  apiOrigin: string;
  serverStatus: "unknown" | "online" | "offline";
  onSelectProfile: (profile: Profile) => void;
  onProfileCreated: (profile: Profile, allProfiles: Profile[]) => void;
  onRefresh: () => Promise<void>;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  // New profile form fields
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(AVATAR_COLORS[1]);
  const [newPhase, setNewPhase] = useState<ProfilePhase>("cut");
  const [newProgramId, setNewProgramId] = useState<string>(programs[0]?.id || "");
  const [newKcal, setNewKcal] = useState("1800");
  const [newProtein, setNewProtein] = useState("135");
  const [newPortion, setNewPortion] = useState("0.85");

  const effectiveProgramId = newProgramId || programs[0]?.id || "";

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      onToast("Enter a name for the new profile", true);
      return;
    }

    const kcalNum = Number(newKcal.trim());
    const proteinNum = Number(newProtein.trim());
    const portionNum = Number(newPortion.trim());

    setCreating(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.createProfile({
        name: trimmed,
        avatar_color: newColor,
        phase: newPhase,
        program_id: effectiveProgramId || undefined,
        kcal: !Number.isNaN(kcalNum) && kcalNum > 0 ? Math.round(kcalNum) : undefined,
        protein: !Number.isNaN(proteinNum) && proteinNum > 0 ? Math.round(proteinNum) : undefined,
        portion: !Number.isNaN(portionNum) && portionNum > 0 ? portionNum : undefined,
        setup_complete: true,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCreatingOpen(false);
      setNewName("");
      onProfileCreated(res.profile, res.profiles);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not create profile", true);
    } finally {
      setCreating(false);
    }
  };

  const statusDotColor =
    serverStatus === "online"
      ? COLORS.pine
      : serverStatus === "offline"
      ? COLORS.danger
      : COLORS.amber;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.root}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, 20) + 20,
            paddingBottom: Math.max(insets.bottom, 20) + 20,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handlePullRefresh()}
            tintColor={COLORS.accent}
          />
        }
      >
        {/* Hero */}
        <View style={styles.hero}>
          <FondMark size={52} />
          <Text style={styles.heroTitle}>Who's using Fond?</Text>
          <Text style={styles.heroSubtitle}>
            Each person gets their own daily targets, check-ins, and training plan — while sharing
            the household meal ballot, pantry, and grocery list.
          </Text>
        </View>

        {/* Connection Error Card */}
        {error ? (
          <Card style={styles.errorCard}>
            <View style={styles.rowBetween}>
              <Text style={[KICKER_TEXT, { color: COLORS.danger }]}>Connection Needed</Text>
              <Badge label="Offline" tone="danger" />
            </View>
            <Text style={styles.errorBody}>{error}</Text>
            <View style={styles.errorActions}>
              <Button
                label="Retry Connection"
                onPress={() => void onRefresh()}
                variant="primary"
                loading={loading}
                style={{ flex: 1 }}
              />
              <Button
                label="Server Settings"
                onPress={onOpenSettings}
                variant="outline"
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : null}

        {/* Loading State */}
        {loading && profiles.length === 0 && !error ? (
          <Card style={styles.loadingCard}>
            <ActivityIndicator size="small" color={COLORS.accent} />
            <Text style={styles.loadingText}>Loading household profiles…</Text>
          </Card>
        ) : null}

        {/* Profile Cards */}
        {profiles.length > 0 ? (
          <View style={styles.profileList}>
            {profiles.map((profile) => {
              const initials = getProfileInitials(profile.name, profile.initials);
              const color = profile.avatar_color || COLORS.accent;
              const programLabel = getProgramName(profile.fitness?.program_id, programs);
              const kcal = profile.nutrition?.targets?.kcal;
              const protein = profile.nutrition?.targets?.protein;
              const macroSummary = [
                kcal ? `${fmtInt(kcal)} kcal` : null,
                protein ? `${fmtInt(protein)}g P` : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <Pressable
                  key={profile.id}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onSelectProfile(profile);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select profile ${profile.name}`}
                  style={({ pressed }) => [
                    styles.profileCard,
                    pressed && styles.profileCardPressed,
                  ]}
                >
                  <View style={[styles.avatarCircle, { backgroundColor: color }]}>
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  </View>

                  <View style={styles.profileInfo}>
                    <View style={styles.profileNameRow}>
                      <Text style={styles.profileName} numberOfLines={1}>
                        {profile.name}
                      </Text>
                      {!profile.setup_complete ? (
                        <Badge label="Tap to personalize" tone="amber" />
                      ) : null}
                    </View>
                    <Text style={styles.profileProgram} numberOfLines={1}>
                      {programLabel}
                    </Text>
                    {macroSummary ? (
                      <Text style={[styles.profileMacros, TABULAR_NUMS]}>{macroSummary}</Text>
                    ) : null}
                  </View>

                  <Text style={styles.chevron}>→</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Add Household Profile */}
        {!creatingOpen ? (
          <Button
            label="+ Add Household Profile"
            onPress={() => {
              void Haptics.selectionAsync();
              setCreatingOpen(true);
            }}
            variant="outline"
            fullWidth
            disabled={Boolean(error) && profiles.length === 0}
          />
        ) : (
          <Card style={styles.createCard}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={KICKER_TEXT}>New Person</Text>
                <Text style={styles.createTitle}>Add Household Profile</Text>
              </View>
              <Pressable
                onPress={() => setCreatingOpen(false)}
                style={styles.cancelLink}
              >
                <Text style={styles.cancelLinkText}>Cancel</Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="Your first name"
                placeholderTextColor={COLORS.mutedLight}
                autoFocus
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Avatar Color</Text>
              <View style={styles.swatchRow}>
                {AVATAR_COLORS.map((hex) => {
                  const selected = newColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setNewColor(hex);
                      }}
                      style={[
                        styles.swatch,
                        { backgroundColor: hex },
                        selected && styles.swatchSelected,
                      ]}
                    >
                      {selected ? <Text style={styles.swatchCheck}>✓</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Blueprint Phase</Text>
              <View style={styles.chipRow}>
                {PHASE_OPTIONS.map((opt) => {
                  const active = newPhase === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setNewPhase(opt.id);
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {programs.length > 0 ? (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Training Program</Text>
                <View style={styles.programList}>
                  {programs.map((prog) => {
                    const active = effectiveProgramId === prog.id;
                    return (
                      <Pressable
                        key={prog.id}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setNewProgramId(prog.id);
                        }}
                        style={[styles.programOpt, active && styles.programOptActive]}
                      >
                        <Text
                          style={[
                            styles.programOptTitle,
                            active && styles.programOptTitleActive,
                          ]}
                        >
                          {prog.name}
                        </Text>
                        {prog.description ? (
                          <Text style={styles.programOptDesc} numberOfLines={2}>
                            {prog.description}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.inputPair}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Daily kcal</Text>
                <TextInput
                  value={newKcal}
                  onChangeText={setNewKcal}
                  keyboardType="number-pad"
                  placeholder="1800"
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS]}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Protein (g)</Text>
                <TextInput
                  value={newProtein}
                  onChangeText={setNewProtein}
                  keyboardType="number-pad"
                  placeholder="135"
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS]}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Shared Meal Portion</Text>
              <View style={styles.chipRow}>
                {PORTION_PRESETS.map((p) => {
                  const val = String(p);
                  const active = newPortion === val;
                  return (
                    <Pressable
                      key={val}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setNewPortion(val);
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive, TABULAR_NUMS]}>
                        {p}×
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Button
              label="Create Profile & Continue"
              onPress={() => void handleCreate()}
              variant="primary"
              loading={creating}
              fullWidth
            />
          </Card>
        )}

        {/* Footer Server Settings Link */}
        <View style={styles.footer}>
          <Pressable
            onPress={onOpenSettings}
            accessibilityRole="button"
            accessibilityLabel="Server Settings"
            style={({ pressed }) => [styles.settingsLink, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
            <Text style={styles.settingsLinkText}>Server Settings</Text>
          </Pressable>
          <Text style={styles.originHint} numberOfLines={1}>
            {apiOrigin.replace(/^https?:\/\//, "")}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: SPACING.xl,
    gap: SPACING.lg,
    flexGrow: 1,
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    gap: SPACING.sm + 2,
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: COLORS.ink,
    letterSpacing: -0.6,
    textAlign: "center",
    marginTop: 4,
  },
  heroSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.muted,
    textAlign: "center",
  },
  errorCard: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
    gap: SPACING.md,
  },
  errorBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.ink,
  },
  errorActions: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  loadingCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.md,
    paddingVertical: SPACING.xl,
  },
  loadingText: {
    fontSize: 14.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  profileList: {
    gap: SPACING.md,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
    shadowColor: "#1c1917",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  profileCardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  profileNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
    letterSpacing: -0.2,
  },
  profileProgram: {
    fontSize: 13.5,
    fontWeight: "500",
    color: COLORS.inkSoft,
  },
  profileMacros: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  chevron: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.mutedLight,
  },
  createCard: {
    gap: SPACING.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  createTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  cancelLink: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  cancelLinkText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  field: {
    flex: 1,
    gap: 6,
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
  inputPair: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  swatchRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchSelected: {
    borderWidth: 2.5,
    borderColor: COLORS.ink,
  },
  swatchCheck: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSoft,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  programList: {
    gap: 8,
  },
  programOpt: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
    gap: 3,
  },
  programOptActive: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pine,
  },
  programOptTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: COLORS.ink,
  },
  programOptTitleActive: {
    color: COLORS.pine,
  },
  programOptDesc: {
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.muted,
  },
  footer: {
    alignItems: "center",
    gap: 4,
    marginTop: SPACING.sm,
  },
  settingsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  settingsLinkText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  originHint: {
    fontSize: 11.5,
    color: COLORS.mutedLight,
  },
});
