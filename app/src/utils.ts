import type {
  Ballot,
  BallotMealSlot,
  BlueprintSummary,
  CutSafetyAlert,
  HouseholdMember,
  MacroValues,
  ProgramExercise,
  VoteValue,
} from "./types";

export const WEEKDAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export const SHORT_DAYS: Record<string, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

export const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtInt(val: number | string | null | undefined, fallback = "—"): string {
  if (val === null || val === undefined || val === "") return fallback;
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.round(n).toLocaleString("en-US");
}

export function fmtNum(
  val: number | string | null | undefined,
  digits = 1,
  fallback = "—"
): string {
  if (val === null || val === undefined || val === "") return fallback;
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return String(Number(n.toFixed(digits)));
}

export function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = String(iso).split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) {
    return String(iso);
  }
  const monthIdx = parts[1] - 1;
  const day = parts[2];
  const month = MONTHS[monthIdx];
  if (!month) return String(iso);
  return `${month} ${day}`;
}

export function fmtWeekRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): string {
  if (!startIso) return "This Week";
  const s = fmtDateShort(startIso);
  const e = endIso ? fmtDateShort(endIso) : "";
  return e ? `${s} – ${e}` : s;
}

export function cap(s: string | null | undefined): string {
  if (!s) return "";
  const str = String(s);
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function pct(val: number | null | undefined, target: number | null | undefined): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Number(val || 0) / Number(target)) * 100)));
}

export function isApprovedVote(v: VoteValue): boolean {
  return v === true || v === "keep" || v === "approved" || v === "yes" || v === "ok";
}

export function getWeekdayFromIso(iso: string | null | undefined): string {
  if (!iso) return WEEKDAY_NAMES[new Date().getDay()];
  const parts = String(iso).split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) {
    return WEEKDAY_NAMES[new Date().getDay()];
  }
  return WEEKDAY_NAMES[new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
}

export function getMembers(
  ballot: Ballot | null,
  blueprint: BlueprintSummary | null
): HouseholdMember[] {
  const raw = ballot?.members || blueprint?.members;
  if (Array.isArray(raw) && raw.length >= 2) {
    return raw.map((m) => ({
      id: m.id || String(m.name || "").toLowerCase(),
      name: m.name || cap(m.id || "Member"),
      portion: m.portion ?? 1,
    }));
  }
  return [
    { id: "brendan", name: "Brendan", portion: 1 },
    { id: "wife", name: "Wife", portion: 0.75 },
  ];
}

export function memberShortInitial(member: HouseholdMember): string {
  const name = member.name || "";
  return name ? name.charAt(0).toUpperCase() : "?";
}

export function getMealMacrosForVoter(
  meal: BallotMealSlot,
  voterId: string
): MacroValues | null {
  if (meal.member_nutrition && meal.member_nutrition[voterId]) {
    return meal.member_nutrition[voterId];
  }
  const per = meal.per_serving;
  if (!per || (per.kcal === undefined && per.protein === undefined)) {
    return null;
  }
  const mult =
    meal.portions && meal.portions[voterId] !== undefined ? Number(meal.portions[voterId]) : 1;
  return {
    kcal: Math.round(Number(per.kcal || 0) * mult),
    protein: Math.round(Number(per.protein || 0) * mult),
    carbs: Math.round(Number(per.carbs || 0) * mult),
    fat: Math.round(Number(per.fat || 0) * mult),
  };
}

export function formatCutAlert(alert: CutSafetyAlert): string {
  if (typeof alert === "string") return alert;
  const name = alert.name || alert.exercise_name || alert.exercise_id || "Lift";
  const msg =
    alert.message ||
    alert.cue ||
    (alert.drop_pct ? `down ${alert.drop_pct}% vs baseline` : "regression detected");
  return `${name}: ${msg}`;
}

export function buildPrefillReps(ex: ProgramExercise): string {
  const prog = ex.progression;
  const sets = Number(ex.sets || prog?.target_sets || 3);
  if (Array.isArray(prog?.recommended_reps) && prog.recommended_reps.length) {
    return prog.recommended_reps.join(",");
  }
  if (typeof prog?.recommended_reps === "string" && prog.recommended_reps.trim()) {
    return prog.recommended_reps.trim();
  }
  const repVal = Number(
    typeof prog?.recommended_reps === "number" ? prog.recommended_reps : (ex.rep_min ?? 10)
  );
  return Array.from({ length: Math.max(1, sets) }, () => repVal).join(",");
}

export function formatLastReps(lastReps: number[] | string | null | undefined): string {
  if (Array.isArray(lastReps) && lastReps.length) return lastReps.join(", ");
  if (typeof lastReps === "string" && lastReps.trim()) return lastReps.trim();
  return "";
}
