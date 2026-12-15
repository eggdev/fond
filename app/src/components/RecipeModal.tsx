import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS, KICKER_TEXT, RADII, SPACING, TABULAR_NUMS } from "../theme";
import type { Ballot, Recipe } from "../types";
import { cap, fmtInt, MEAL_LABELS, SHORT_DAYS } from "../utils";
import { Badge, Button, Card } from "./Primitives";
import { SheetModal } from "./SheetModal";

export function RecipeModal({
  visible,
  recipe,
  loading,
  ballot,
  onClose,
  onAddToBallot,
}: {
  visible: boolean;
  recipe: Recipe | null;
  loading?: boolean;
  ballot: Ballot | null;
  onClose: () => void;
  onAddToBallot?: (recipeId: string, date: string, meal: string) => Promise<void>;
}) {
  const slotOptions = useMemo(() => {
    const out: Array<{ value: string; date: string; meal: string; label: string }> = [];
    if (!ballot?.days) return out;
    for (const d of ballot.days) {
      for (const m of d.meals || []) {
        const dayShort = SHORT_DAYS[d.weekday.toLowerCase()] || cap(d.weekday);
        const mealLabel = MEAL_LABELS[m.meal] || cap(m.meal);
        out.push({
          value: `${d.date}|${m.meal}`,
          date: d.date,
          meal: m.meal,
          label: `${dayShort} ${mealLabel}`,
        });
      }
    }
    return out;
  }, [ballot]);

  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slotOptions.length) {
      setSelectedSlot("");
      return;
    }
    const defaultDinner = slotOptions.find((s) => s.meal === "dinner");
    setSelectedSlot((defaultDinner || slotOptions[0]).value);
  }, [slotOptions, recipe?.id]);

  const handleAdd = async () => {
    if (!recipe || !selectedSlot || !onAddToBallot) return;
    const [date, meal] = selectedSlot.split("|");
    if (!date || !meal) return;
    setSubmitting(true);
    try {
      await onAddToBallot(recipe.id, date, meal);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const protein = recipe?.protein ?? recipe?.protein_g;
  const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
  const steps = Array.isArray(recipe?.steps) ? recipe.steps : [];

  return (
    <SheetModal
      visible={visible}
      onClose={onClose}
      kicker="Recipe"
      title={recipe?.name || recipe?.title || (loading ? "Loading…" : "Recipe")}
    >
      {!recipe ? (
        <Text style={styles.empty}>
          {loading ? "Fetching recipe details…" : "Recipe details not found in library."}
        </Text>
      ) : (
        <>
          <View style={styles.metaRow}>
            {recipe.minutes ? <Badge label={`${fmtInt(recipe.minutes)} min`} numeric /> : null}
            {recipe.cuisine ? <Badge label={cap(recipe.cuisine)} /> : null}
            {recipe.protein_type ? <Badge label={cap(recipe.protein_type)} /> : null}
            {recipe.is_autopilot ? <Badge label="Autopilot" tone="pine" /> : null}
          </View>

          <View style={styles.macroStrip}>
            <MacroCell value={fmtInt(recipe.kcal)} label="kcal" />
            <MacroCell value={`${fmtInt(protein)}g`} label="protein" highlight />
            <MacroCell value={`${fmtInt(recipe.carbs)}g`} label="carbs" />
            <MacroCell value={`${fmtInt(recipe.fat)}g`} label="fat" />
            <MacroCell value={`${fmtInt(recipe.fiber)}g`} label="fiber" />
          </View>

          {slotOptions.length > 0 && onAddToBallot ? (
            <Card tight style={styles.addCard}>
              <Text style={KICKER_TEXT}>Add to This Week's Ballot</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.slotChips}
              >
                {slotOptions.map((opt) => {
                  const active = opt.value === selectedSlot;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setSelectedSlot(opt.value)}
                      style={[styles.slotChip, active && styles.slotChipActive]}
                    >
                      <Text style={[styles.slotChipText, active && styles.slotChipTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Button
                label="Drop Into Selected Slot"
                onPress={handleAdd}
                variant="primary"
                loading={submitting}
                fullWidth
              />
            </Card>
          ) : null}

          {ingredients.length > 0 ? (
            <View style={styles.section}>
              <Text style={KICKER_TEXT}>Ingredients (per base recipe)</Text>
              <Card tight style={styles.listCard}>
                {ingredients.map((ing, idx) => {
                  if (typeof ing === "string") {
                    return (
                      <Text key={idx} style={styles.listItem}>
                        • {ing}
                      </Text>
                    );
                  }
                  const name = ing.name || ing.item || "";
                  const amt =
                    ing.amount_text ||
                    (ing.amount != null ? `${ing.amount} ${ing.unit || ""}`.trim() : "");
                  return (
                    <Text key={idx} style={styles.listItem}>
                      • {amt ? <Text style={[styles.bold, TABULAR_NUMS]}>{amt} </Text> : null}
                      {name}
                    </Text>
                  );
                })}
              </Card>
            </View>
          ) : null}

          {steps.length > 0 ? (
            <View style={styles.section}>
              <Text style={KICKER_TEXT}>Steps</Text>
              <Card tight style={styles.listCard}>
                {steps.map((s, idx) => {
                  const text = typeof s === "string" ? s : s.text || "";
                  return (
                    <View key={idx} style={styles.stepRow}>
                      <View style={styles.stepNum}>
                        <Text style={[styles.stepNumText, TABULAR_NUMS]}>{idx + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{text}</Text>
                    </View>
                  );
                })}
              </Card>
            </View>
          ) : null}
        </>
      )}
    </SheetModal>
  );
}

function MacroCell({
  value,
  label,
  highlight = false,
}: {
  value: string;
  label: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.macroCell}>
      <Text style={[styles.macroVal, TABULAR_NUMS, highlight && { color: COLORS.accent }]}>
        {value}
      </Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: SPACING.xl,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  macroStrip: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
  },
  macroCell: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  macroVal: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  macroLabel: {
    fontSize: 11,
    color: COLORS.muted,
  },
  addCard: {
    backgroundColor: COLORS.surface,
    gap: SPACING.sm + 2,
  },
  slotChips: {
    gap: 6,
    paddingVertical: 2,
  },
  slotChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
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
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  slotChipTextActive: {
    color: COLORS.white,
  },
  section: {
    gap: SPACING.sm,
  },
  listCard: {
    gap: 8,
  },
  listItem: {
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.ink,
  },
  bold: {
    fontWeight: "700",
  },
  stepRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSoft,
  },
  stepText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.ink,
  },
});
