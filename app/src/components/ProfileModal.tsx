import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { BlueprintApiClient } from "../api";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { Profile, ProfileId, ProfilePhase, ProgramMeta } from "../types";
import {
  AVATAR_COLORS,
  fmtInt,
  getProfileInitials,
  getProgramName,
  parseCsvTags,
  PHASE_OPTIONS,
  PORTION_PRESETS,
  SHORT_DAYS,
} from "../utils";
import { Badge, Button, Card } from "./Primitives";
import { SheetModal } from "./SheetModal";

export function ProfileModal({
  visible,
  api,
  activeProfile,
  profiles,
  programs,
  onClose,
  onProfileSaved,
  onSwitchProfile,
  onProfileCreated,
  onProfileDeleted,
  onOpenPicker,
  onOpenSettings,
  onToast,
}: {
  visible: boolean;
  api: BlueprintApiClient;
  activeProfile: Profile | null;
  profiles: Profile[];
  programs: ProgramMeta[];
  onClose: () => void;
  onProfileSaved: (updated: Profile, allProfiles: Profile[]) => Promise<void>;
  onSwitchProfile: (profileId: ProfileId) => void;
  onProfileCreated: (
    created: Profile,
    allProfiles: Profile[],
    switchImmediately: boolean
  ) => void;
  onProfileDeleted: (deletedId: ProfileId, remainingProfiles: Profile[]) => void;
  onOpenPicker: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  // Edit active profile state
  const [name, setName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_COLORS[0]);
  const [phase, setPhase] = useState<ProfilePhase>("cut");
  const [programId, setProgramId] = useState("");
  const [trainingKcal, setTrainingKcal] = useState("");
  const [restKcal, setRestKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [portion, setPortion] = useState("1.0");
  const [avoidText, setAvoidText] = useState("");
  const [allergiesText, setAllergiesText] = useState("");
  const [stepsDaily, setStepsDaily] = useState("");
  const [sleepMin, setSleepMin] = useState("");
  const [sleepMax, setSleepMax] = useState("");
  const [creatineEnabled, setCreatineEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add new profile state
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(AVATAR_COLORS[1]);
  const [newPhase, setNewPhase] = useState<ProfilePhase>("cut");
  const [newProgramId, setNewProgramId] = useState("");
  const [newKcal, setNewKcal] = useState("1800");
  const [newProtein, setNewProtein] = useState("135");
  const [newPortion, setNewPortion] = useState("0.85");
  const [switchToNew, setSwitchToNew] = useState(true);
  const [creating, setCreating] = useState(false);

  // Delete confirmation state
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !activeProfile) return;
    setName(activeProfile.name || "");
    setAvatarColor(activeProfile.avatar_color || AVATAR_COLORS[0]);
    setPhase(activeProfile.blueprint?.phase || "cut");
    setProgramId(activeProfile.fitness?.program_id || programs[0]?.id || "");

    const baseKcal = activeProfile.nutrition?.targets?.kcal;
    const tKcal = activeProfile.nutrition?.training_day_targets?.kcal ?? baseKcal;
    const rKcal = activeProfile.nutrition?.rest_day_targets?.kcal ?? baseKcal;
    setTrainingKcal(tKcal != null ? String(Math.round(tKcal)) : "");
    setRestKcal(rKcal != null ? String(Math.round(rKcal)) : "");
    setProtein(
      activeProfile.nutrition?.targets?.protein != null
        ? String(Math.round(activeProfile.nutrition.targets.protein))
        : ""
    );
    setPortion(
      activeProfile.nutrition?.portion != null ? String(activeProfile.nutrition.portion) : "1.0"
    );
    setAvoidText((activeProfile.nutrition?.avoid || []).join(", "));
    setAllergiesText((activeProfile.nutrition?.allergies || []).join(", "));

    const goals = activeProfile.blueprint?.goals;
    setStepsDaily(goals?.steps_daily != null ? String(Math.round(goals.steps_daily)) : "9000");
    setSleepMin(goals?.sleep_hours_range?.[0] != null ? String(goals.sleep_hours_range[0]) : "7");
    setSleepMax(goals?.sleep_hours_range?.[1] != null ? String(goals.sleep_hours_range[1]) : "9");
    setCreatineEnabled((goals?.creatine_g ?? 5) > 0);

    setAddOpen(false);
    setArmedDeleteId(null);
    setNewProgramId(programs[0]?.id || "");
  }, [visible, activeProfile, programs]);

  const handleSaveProfile = async () => {
    if (!activeProfile) return;
    const cleanName = name.trim();
    if (!cleanName) {
      onToast("Display name cannot be empty", true);
      return;
    }

    const tKcalNum = Number(trainingKcal.trim());
    const rKcalNum = Number(restKcal.trim());
    const proNum = Number(protein.trim());
    const portionNum = Number(portion.trim());
    const stepsNum = Number(stepsDaily.trim());
    const sleepMinNum = Number(sleepMin.trim());
    const sleepMaxNum = Number(sleepMax.trim());

    const validTKcal = !Number.isNaN(tKcalNum) && tKcalNum > 0 ? Math.round(tKcalNum) : undefined;
    const validRKcal = !Number.isNaN(rKcalNum) && rKcalNum > 0 ? Math.round(rKcalNum) : undefined;
    const derivedKcal =
      validTKcal && validRKcal
        ? Math.round((validTKcal * 4 + validRKcal * 3) / 7)
        : validTKcal || validRKcal;

    setSaving(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.updateProfile(activeProfile.id, {
        name: cleanName,
        avatar_color: avatarColor,
        phase,
        program_id: programId || undefined,
        kcal: derivedKcal,
        training_kcal: validTKcal,
        rest_kcal: validRKcal,
        protein: !Number.isNaN(proNum) && proNum > 0 ? Math.round(proNum) : undefined,
        portion: !Number.isNaN(portionNum) && portionNum > 0 ? portionNum : undefined,
        avoid: parseCsvTags(avoidText),
        allergies: parseCsvTags(allergiesText),
        steps_daily: !Number.isNaN(stepsNum) && stepsNum > 0 ? Math.round(stepsNum) : undefined,
        sleep_min: !Number.isNaN(sleepMinNum) && sleepMinNum > 0 ? sleepMinNum : undefined,
        sleep_max: !Number.isNaN(sleepMaxNum) && sleepMaxNum > 0 ? sleepMaxNum : undefined,
        creatine_g: creatineEnabled ? 5 : 0,
        setup_complete: true,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onProfileSaved(res.profile, res.profiles);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save profile", true);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProfile = async () => {
    const cleanName = newName.trim();
    if (!cleanName) {
      onToast("Enter a name for the new profile", true);
      return;
    }

    const kcalNum = Number(newKcal.trim());
    const proNum = Number(newProtein.trim());
    const portionNum = Number(newPortion.trim());

    setCreating(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.createProfile({
        name: cleanName,
        avatar_color: newColor,
        phase: newPhase,
        program_id: newProgramId || programs[0]?.id || undefined,
        kcal: !Number.isNaN(kcalNum) && kcalNum > 0 ? Math.round(kcalNum) : undefined,
        protein: !Number.isNaN(proNum) && proNum > 0 ? Math.round(proNum) : undefined,
        portion: !Number.isNaN(portionNum) && portionNum > 0 ? portionNum : undefined,
        setup_complete: true,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setNewName("");
      setAddOpen(false);
      onProfileCreated(res.profile, res.profiles, switchToNew);
      if (switchToNew) {
        onClose();
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not create profile", true);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProfile = async (profileId: ProfileId) => {
    if (armedDeleteId !== profileId) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setArmedDeleteId(profileId);
      return;
    }
    setDeletingId(profileId);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.deleteProfile(profileId);
      setArmedDeleteId(null);
      onProfileDeleted(profileId, res.profiles);
      onToast("Profile removed");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not remove profile", true);
    } finally {
      setDeletingId(null);
    }
  };

  const needsSetup = Boolean(activeProfile && !activeProfile.setup_complete);

  return (
    <SheetModal
      visible={visible}
      onClose={onClose}
      kicker={needsSetup ? "Welcome to Fond" : "Personal Profile"}
      title={needsSetup ? "Personalize Your Profile" : activeProfile?.name || "Profile"}
    >
      {activeProfile ? (
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <View
              style={[
                styles.previewAvatar,
                { backgroundColor: avatarColor || COLORS.accent },
              ]}
            >
              <Text style={styles.previewAvatarText}>
                {getProfileInitials(name || activeProfile.name, activeProfile.initials)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={KICKER_TEXT}>My Profile</Text>
              <Text style={styles.sectionTitle}>Targets, Preferences & Plan</Text>
            </View>
          </View>

          {needsSetup ? (
            <View style={styles.welcomeBanner}>
              <Text style={styles.welcomeBannerText}>
                Enter your real name, training program, and daily targets so your Blueprint and
                shared household meal ballot are tuned for you.
              </Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Display Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Avatar Color</Text>
            <View style={styles.swatchRow}>
              {AVATAR_COLORS.map((hex) => {
                const selected = avatarColor === hex;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setAvatarColor(hex);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Select color ${hex}`}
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
            <Text style={styles.fieldLabel}>Phase</Text>
            <View style={styles.chipRow}>
              {PHASE_OPTIONS.map((opt) => {
                const active = phase === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setPhase(opt.id);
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
                  const active = programId === prog.id;
                  const daysLabel = (prog.training_days || [])
                    .map((d) => SHORT_DAYS[d.toLowerCase()] || d)
                    .join(" · ");
                  return (
                    <Pressable
                      key={prog.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setProgramId(prog.id);
                      }}
                      style={[styles.programCard, active && styles.programCardActive]}
                    >
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            styles.programTitle,
                            active && styles.programTitleActive,
                          ]}
                        >
                          {prog.name}
                        </Text>
                        {active ? <Badge label="Selected" tone="pine" /> : null}
                      </View>
                      {prog.description ? (
                        <Text style={styles.programDesc}>{prog.description}</Text>
                      ) : null}
                      {daysLabel ? (
                        <Text style={styles.programDays}>Training: {daysLabel}</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.divider} />
          <Text style={KICKER_TEXT}>Nutrition Targets</Text>

          <View style={styles.inputPair}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Training Day (kcal)</Text>
              <TextInput
                value={trainingKcal}
                onChangeText={setTrainingKcal}
                keyboardType="number-pad"
                placeholder="2250"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Rest Day (kcal)</Text>
              <TextInput
                value={restKcal}
                onChangeText={setRestKcal}
                keyboardType="number-pad"
                placeholder="2000"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
          </View>

          <View style={styles.inputPair}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Daily Protein (g)</Text>
              <TextInput
                value={protein}
                onChangeText={setProtein}
                keyboardType="number-pad"
                placeholder="160"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Shared Portion (×)</Text>
              <TextInput
                value={portion}
                onChangeText={setPortion}
                keyboardType="decimal-pad"
                placeholder="1.0"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
          </View>

          <View style={styles.chipRow}>
            {PORTION_PRESETS.map((p) => {
              const val = String(p);
              const active = Number(portion) === p;
              return (
                <Pressable
                  key={val}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setPortion(val);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, TABULAR_NUMS]}>
                    {p}× portion
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Foods to Avoid (comma-separated)</Text>
            <TextInput
              value={avoidText}
              onChangeText={setAvoidText}
              placeholder="e.g. cilantro, mushrooms, liver"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Allergies (comma-separated)</Text>
            <TextInput
              value={allergiesText}
              onChangeText={setAllergiesText}
              placeholder="e.g. shellfish, peanuts"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
          </View>

          <View style={styles.divider} />
          <Text style={KICKER_TEXT}>Daily Blueprint Goals</Text>

          <View style={styles.inputPair}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Daily Steps</Text>
              <TextInput
                value={stepsDaily}
                onChangeText={setStepsDaily}
                keyboardType="number-pad"
                placeholder="9000"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Sleep Min (hr)</Text>
              <TextInput
                value={sleepMin}
                onChangeText={setSleepMin}
                keyboardType="decimal-pad"
                placeholder="7"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Sleep Max (hr)</Text>
              <TextInput
                value={sleepMax}
                onChangeText={setSleepMax}
                keyboardType="decimal-pad"
                placeholder="9"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, TABULAR_NUMS]}
              />
            </View>
          </View>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setCreatineEnabled((v) => !v);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: creatineEnabled }}
            style={[styles.toggleRow, creatineEnabled && styles.toggleRowOn]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleTitle, creatineEnabled && styles.toggleTitleOn]}>
                Daily Creatine (5g)
              </Text>
              <Text style={styles.toggleSub}>
                Include creatine in your daily Blueprint pillar checklist
              </Text>
            </View>
            <Badge
              label={creatineEnabled ? "On · 5g" : "Off"}
              tone={creatineEnabled ? "pine" : "neutral"}
            />
          </Pressable>

          <Button
            label={needsSetup ? "Save & Start Fond" : "Save Profile"}
            onPress={() => void handleSaveProfile()}
            variant="primary"
            loading={saving}
            fullWidth
          />
        </Card>
      ) : null}

      {/* Household & Device Section */}
      <Card style={styles.sectionCard}>
        <View>
          <Text style={KICKER_TEXT}>Household & Device</Text>
          <Text style={styles.sectionTitle}>Switch or Add Profile</Text>
        </View>

        <View style={styles.memberList}>
          {profiles.map((p, idx) => {
            const isCurrent = p.id === activeProfile?.id;
            const initials = getProfileInitials(p.name, p.initials);
            const progName = getProgramName(p.fitness?.program_id, programs);
            const canDelete = p.role !== "owner" && profiles.length > 1 && !isCurrent;
            const isArmed = armedDeleteId === p.id;

            return (
              <View
                key={p.id}
                style={[styles.memberRow, idx > 0 && styles.memberRowBorder]}
              >
                <View
                  style={[
                    styles.memberAvatar,
                    { backgroundColor: p.avatar_color || COLORS.accent },
                  ]}
                >
                  <Text style={styles.memberAvatarText}>{initials}</Text>
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.memberNameRow}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    {isCurrent ? <Badge label="Active" tone="pine" /> : null}
                  </View>
                  <Text style={[styles.memberMeta, TABULAR_NUMS]} numberOfLines={1}>
                    {progName} · {fmtInt(p.nutrition?.targets?.kcal)} kcal
                  </Text>
                </View>

                {!isCurrent ? (
                  <View style={styles.memberActions}>
                    <Button
                      label={`Switch to ${p.name}`}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onSwitchProfile(p.id);
                        onClose();
                      }}
                      variant="soft"
                      compact
                    />
                    {canDelete ? (
                      <Button
                        label={isArmed ? "Confirm" : "Remove"}
                        onPress={() => void handleDeleteProfile(p.id)}
                        variant={isArmed ? "dangerSoft" : "outline"}
                        loading={deletingId === p.id}
                        compact
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {!addOpen ? (
          <Button
            label="+ Add Profile"
            onPress={() => {
              void Haptics.selectionAsync();
              setAddOpen(true);
            }}
            variant="soft"
            fullWidth
          />
        ) : (
          <View style={styles.addBox}>
            <View style={styles.rowBetween}>
              <Text style={KICKER_TEXT}>New Household Profile</Text>
              <Pressable onPress={() => setAddOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>

            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Display name"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />

            <View style={styles.swatchRow}>
              {AVATAR_COLORS.map((hex) => {
                const selected = newColor === hex;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => setNewColor(hex)}
                    style={[
                      styles.swatchSm,
                      { backgroundColor: hex },
                      selected && styles.swatchSelected,
                    ]}
                  >
                    {selected ? <Text style={styles.swatchCheck}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.chipRow}>
              {PHASE_OPTIONS.map((opt) => {
                const active = newPhase === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setNewPhase(opt.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {programs.length > 0 ? (
              <View style={styles.chipRow}>
                {programs.map((prog) => {
                  const active = (newProgramId || programs[0]?.id) === prog.id;
                  return (
                    <Pressable
                      key={prog.id}
                      onPress={() => setNewProgramId(prog.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {prog.name}
                      </Text>
                    </Pressable>
                  );
                })}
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
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Portion</Text>
                <TextInput
                  value={newPortion}
                  onChangeText={setNewPortion}
                  keyboardType="decimal-pad"
                  placeholder="0.85"
                  placeholderTextColor={COLORS.mutedLight}
                  style={[styles.input, TABULAR_NUMS]}
                />
              </View>
            </View>

            <Pressable
              onPress={() => setSwitchToNew((v) => !v)}
              style={styles.switchCheckRow}
            >
              <View style={[styles.checkbox, switchToNew && styles.checkboxOn]}>
                {switchToNew ? <Text style={styles.checkmark}>✓</Text> : null}
              </View>
              <Text style={styles.switchCheckLabel}>Switch this device to the new profile</Text>
            </Pressable>

            <Button
              label={switchToNew ? "Create & Switch" : "Create Profile"}
              onPress={() => void handleCreateProfile()}
              variant="pine"
              loading={creating}
              fullWidth
            />
          </View>
        )}

        <View style={styles.divider} />

        <View style={styles.deviceActions}>
          <Button
            label="Server & Connection Settings"
            onPress={onOpenSettings}
            variant="outline"
            fullWidth
          />
          <Button
            label="Open Full Profile Picker"
            onPress={() => {
              onClose();
              onOpenPicker();
            }}
            variant="soft"
            compact
            fullWidth
          />
        </View>
      </Card>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    gap: SPACING.md,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  previewAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  previewAvatarText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  welcomeBanner: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  welcomeBannerText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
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
  swatchSm: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchSelected: {
    borderWidth: 2.5,
    borderColor: COLORS.ink,
  },
  swatchCheck: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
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
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.inkSoft,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  programList: {
    gap: 8,
  },
  programCard: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
    gap: 4,
  },
  programCardActive: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pine,
  },
  programTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: COLORS.ink,
    flex: 1,
  },
  programTitleActive: {
    color: COLORS.pine,
  },
  programDesc: {
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.muted,
  },
  programDays: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 2,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
  },
  toggleRowOn: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
  },
  toggleTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: COLORS.ink,
  },
  toggleTitleOn: {
    color: COLORS.pine,
  },
  toggleSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  memberList: {
    gap: 2,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
    paddingVertical: 10,
  },
  memberRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: "800",
  },
  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  memberMeta: {
    fontSize: 12,
    color: COLORS.muted,
  },
  memberActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
    gap: SPACING.sm + 2,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  switchCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
  },
  checkboxOn: {
    backgroundColor: COLORS.pine,
    borderColor: COLORS.pine,
  },
  checkmark: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  switchCheckLabel: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  deviceActions: {
    gap: SPACING.sm,
  },
});
