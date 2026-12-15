import { useMemo, useState } from "react";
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
import { Badge, Button, Card, ErrorBanner } from "../components/Primitives";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { PantryIntakeResponse, PantryLot, PantrySnapshot, Recipe } from "../types";
import { cap, fmtDateShort, fmtInt, fmtNum } from "../utils";

type KitchenSubtab = "recipes" | "pantry";
type RecipeChipId = "all" | "high_protein" | "quick" | "dinner" | "lunch" | "breakfast" | "autopilot";
type StorageChoice = "" | "fridge" | "freezer" | "pantry";

const RECIPE_CHIPS: Array<{ id: RecipeChipId; label: string }> = [
  { id: "all", label: "All" },
  { id: "high_protein", label: "High Protein 45g+" },
  { id: "quick", label: "Quick ≤25m" },
  { id: "dinner", label: "Dinner" },
  { id: "lunch", label: "Lunch" },
  { id: "breakfast", label: "Breakfast" },
  { id: "autopilot", label: "Autopilot" },
];

const STORAGE_OPTIONS: Array<{ id: StorageChoice; label: string }> = [
  { id: "", label: "Auto" },
  { id: "fridge", label: "Fridge" },
  { id: "freezer", label: "Freezer" },
  { id: "pantry", label: "Pantry" },
];

export function KitchenScreen({
  api,
  recipes,
  pantry,
  loading,
  error,
  onPantryChange,
  onRefresh,
  onOpenRecipe,
  onOpenSettings,
  onToast,
}: {
  api: BlueprintApiClient;
  recipes: Recipe[] | null;
  pantry: PantrySnapshot | null;
  loading: boolean;
  error: string | null;
  onPantryChange: (next: PantrySnapshot) => void;
  onRefresh: () => Promise<void>;
  onOpenRecipe: (recipeId: string) => void;
  onOpenSettings: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [subtab, setSubtab] = useState<KitchenSubtab>("recipes");
  const [refreshing, setRefreshing] = useState(false);

  // Recipes state
  const [recipeQuery, setRecipeQuery] = useState("");
  const [recipeChip, setRecipeChip] = useState<RecipeChipId>("all");

  // Pantry intake state
  const [intakeText, setIntakeText] = useState("");
  const [intakeStorage, setIntakeStorage] = useState<StorageChoice>("");
  const [intakePreview, setIntakePreview] = useState<PantryIntakeResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredRecipes = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase();
    return (recipes || []).filter((r) => {
      if (q) {
        const hay = [r.name, r.cuisine, r.protein_type, ...(r.meals || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (recipeChip === "high_protein" && Number(r.protein || 0) < 45) return false;
      if (recipeChip === "quick" && Number(r.minutes || 999) > 25) return false;
      if (recipeChip === "dinner" && !(r.meals || []).includes("dinner")) return false;
      if (recipeChip === "lunch" && !(r.meals || []).includes("lunch")) return false;
      if (recipeChip === "breakfast" && !(r.meals || []).includes("breakfast")) return false;
      if (recipeChip === "autopilot" && !r.is_autopilot) return false;
      return true;
    });
  }, [recipes, recipeQuery, recipeChip]);

  const lots = pantry?.lots || [];
  const outItems = pantry?.out || [];
  const expiringCount = Number(pantry?.summary?.expiring_soon || 0);

  const { expiringLots, otherLots } = useMemo(() => {
    const exp: PantryLot[] = [];
    const rest: PantryLot[] = [];
    for (const lot of lots) {
      const st = String(lot.status || "").toLowerCase();
      if (st.includes("expir") || st.includes("soon") || st.includes("urgent") || st.includes("today")) {
        exp.push(lot);
      } else {
        rest.push(lot);
      }
    }
    return { expiringLots: exp, otherLots: rest };
  }, [lots]);

  const handleIntake = async (apply: boolean) => {
    const clean = intakeText.trim();
    if (!clean) {
      onToast("Paste at least one food item first", true);
      return;
    }
    if (apply) setApplying(true);
    else setPreviewing(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await api.postPantryIntake({
        text: clean,
        apply,
        storage: intakeStorage || undefined,
      });
      if (apply) {
        setIntakePreview(null);
        setIntakeText("");
        if (res.pantry) {
          onPantryChange(res.pantry);
        } else {
          await onRefresh();
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onToast("Added to pantry");
      } else {
        setIntakePreview(res);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Pantry intake failed", true);
    } finally {
      setPreviewing(false);
      setApplying(false);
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

      {/* Segmented Switcher */}
      <View style={styles.segmented}>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setSubtab("recipes");
          }}
          style={[styles.segBtn, subtab === "recipes" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subtab === "recipes" && styles.segTextActive, TABULAR_NUMS]}>
            Recipes ({recipes ? recipes.length : 38})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setSubtab("pantry");
          }}
          style={[styles.segBtn, subtab === "pantry" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subtab === "pantry" && styles.segTextActive]}>Pantry</Text>
          {expiringCount > 0 ? (
            <Badge label={`${expiringCount} soon`} tone="amber" numeric />
          ) : null}
        </Pressable>
      </View>

      {subtab === "recipes" ? (
        <>
          <Card tight style={styles.sectionStackSm}>
            <TextInput
              value={recipeQuery}
              onChangeText={setRecipeQuery}
              placeholder={`Search ${recipes?.length || 38} recipes by name, protein, or cuisine…`}
              placeholderTextColor={COLORS.mutedLight}
              style={styles.searchInput}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {RECIPE_CHIPS.map((c) => {
                const active = recipeChip === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setRecipeChip(c.id);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>

          {recipes === null ? (
            <Card>
              <Text style={styles.emptyText}>
                {loading ? "Loading recipe library…" : "Pull down to load recipes."}
              </Text>
            </Card>
          ) : filteredRecipes.length === 0 ? (
            <Card>
              <Text style={styles.emptyText}>No recipes match "{recipeQuery}".</Text>
            </Card>
          ) : (
            filteredRecipes.map((r) => {
              const pShare =
                r.pantry_share != null
                  ? Math.round(Number(r.pantry_share) * (Number(r.pantry_share) <= 1 ? 100 : 1))
                  : null;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => onOpenRecipe(r.id)}
                  style={({ pressed }) => [styles.recipeCard, pressed && { opacity: 0.82 }]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.recipeName}>{r.name}</Text>
                    {r.is_autopilot ? <Badge label="Autopilot" tone="pine" /> : null}
                  </View>
                  <View style={styles.metaRow}>
                    <Badge label={`${fmtInt(r.protein)}g P`} tone="accent" numeric />
                    <Badge label={`${fmtInt(r.kcal)} kcal`} numeric />
                    {r.minutes ? <Badge label={`${fmtInt(r.minutes)}m`} numeric /> : null}
                    {r.cuisine ? <Badge label={cap(r.cuisine)} /> : null}
                    {pShare !== null ? (
                      <Badge label={`${pShare}% in house`} tone="pine" numeric />
                    ) : null}
                    {r.rating ? <Badge label={`★ ${fmtNum(r.rating, 1)}`} numeric /> : null}
                  </View>
                </Pressable>
              );
            })
          )}
        </>
      ) : (
        <>
          {/* Pantry Summary */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryLabel}>In House</Text>
              <Text style={[styles.summaryVal, TABULAR_NUMS]}>
                {fmtInt(pantry?.summary?.total ?? lots.length)}
              </Text>
            </View>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryLabel}>Use Soon</Text>
              <Text
                style={[
                  styles.summaryVal,
                  TABULAR_NUMS,
                  expiringCount > 0 && { color: COLORS.amber },
                ]}
              >
                {fmtInt(expiringCount)}
              </Text>
            </View>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryLabel}>Out Staples</Text>
              <Text style={[styles.summaryVal, TABULAR_NUMS]}>{fmtInt(outItems.length)}</Text>
            </View>
          </View>

          {/* Quick Pantry Intake */}
          <Card style={styles.sectionStackSm}>
            <View>
              <Text style={KICKER_TEXT}>Quick Pantry Intake</Text>
              <Text style={styles.cardTitle}>Paste Shopping List or Items</Text>
            </View>

            <TextInput
              value={intakeText}
              onChangeText={setIntakeText}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              placeholder="e.g. chicken breast 2 lb, greek yogurt 32 oz, spinach 5 oz"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.textarea}
            />

            <View style={styles.storageRow}>
              {STORAGE_OPTIONS.map((opt) => {
                const active = intakeStorage === opt.id;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => setIntakeStorage(opt.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Button
              label="Preview Items"
              onPress={() => void handleIntake(false)}
              variant="ink"
              loading={previewing}
              fullWidth
            />

            {intakePreview ? (
              <View style={styles.previewBox}>
                <Text style={styles.previewTitle}>
                  Preview ({(intakePreview.entries || []).length} items detected)
                </Text>
                {(intakePreview.entries || []).map((entry, idx) => {
                  if (typeof entry === "string") {
                    return (
                      <Text key={idx} style={styles.previewItem}>
                        • {entry}
                      </Text>
                    );
                  }
                  const label = entry.name || entry.item || entry.raw || "Item";
                  const qty = entry.amount_text || (entry.amount != null ? String(entry.amount) : "");
                  const store = entry.storage ? ` · ${entry.storage}` : "";
                  return (
                    <Text key={idx} style={styles.previewItem}>
                      • <Text style={styles.bold}>{label}</Text>
                      {qty ? ` (${qty})` : ""}
                      {store}
                    </Text>
                  );
                })}
                <View style={styles.previewActions}>
                  <Button
                    label="Apply to Pantry"
                    onPress={() => void handleIntake(true)}
                    variant="pine"
                    loading={applying}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Clear"
                    onPress={() => setIntakePreview(null)}
                    variant="soft"
                  />
                </View>
              </View>
            ) : null}
          </Card>

          {/* Expiring Soon */}
          {expiringLots.length > 0 ? (
            <Card style={styles.expiringCard}>
              <Text style={[KICKER_TEXT, { color: COLORS.amber }]}>Priority — Use Soon</Text>
              {expiringLots.map((lot, idx) => (
                <LotRow key={`exp-${idx}`} lot={lot} highlight idx={idx} />
              ))}
            </Card>
          ) : null}

          {/* Pantry Inventory */}
          <Card style={styles.sectionStackSm}>
            <Text style={KICKER_TEXT}>Pantry Inventory</Text>
            {otherLots.length > 0 ? (
              otherLots.map((lot, idx) => <LotRow key={`lot-${idx}`} lot={lot} idx={idx} />)
            ) : lots.length > 0 ? (
              <Text style={styles.mutedSm}>All current lots are listed in Use Soon above.</Text>
            ) : (
              <Text style={styles.emptyText}>No lots logged in the pantry yet.</Text>
            )}
          </Card>

          {/* Marked Out of Stock */}
          {outItems.length > 0 ? (
            <Card style={styles.sectionStackSm}>
              <Text style={KICKER_TEXT}>Marked Out of Stock</Text>
              <View style={styles.metaRow}>
                {outItems.map((o, idx) => (
                  <Badge
                    key={idx}
                    label={typeof o === "string" ? o : o.name || o.item || "Item"}
                  />
                ))}
              </View>
            </Card>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function LotRow({
  lot,
  highlight = false,
  idx,
}: {
  lot: PantryLot;
  highlight?: boolean;
  idx: number;
}) {
  return (
    <View style={[styles.lotRow, idx > 0 && styles.lotRowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.lotName}>{lot.name || lot.item}</Text>
        <Text style={[styles.mutedSm, TABULAR_NUMS]}>
          {[lot.amount_text, lot.storage ? cap(lot.storage) : null].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {lot.use_by ? (
        <Badge
          label={`Use by ${fmtDateShort(lot.use_by)}`}
          tone={highlight ? "amber" : "neutral"}
          numeric
        />
      ) : null}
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
  sectionStackSm: { gap: SPACING.sm + 2 },
  segmented: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADII.sm + 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  segBtnActive: {
    backgroundColor: COLORS.card,
  },
  segText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.muted,
  },
  segTextActive: {
    color: COLORS.ink,
    fontWeight: "700",
  },
  searchInput: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  chipRow: {
    gap: 6,
    paddingVertical: 2,
  },
  storageRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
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
  recipeCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  summaryCell: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  summaryVal: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.ink,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  textarea: {
    minHeight: 86,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    padding: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  previewBox: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: 6,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.pine,
  },
  previewItem: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  previewActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
  expiringCard: {
    borderColor: COLORS.amberBorder,
    gap: 4,
  },
  lotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    gap: SPACING.sm,
  },
  lotRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  lotName: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.ink,
  },
  mutedSm: {
    fontSize: 12.5,
    color: COLORS.muted,
  },
  bold: {
    fontWeight: "700",
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: SPACING.lg,
  },
});
