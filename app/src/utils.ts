import type {
  Ballot,
  BallotMealSlot,
  BlueprintSummary,
  CutSafetyAlert,
  HouseholdMember,
  MacroValues,
  Profile,
  ProfilePhase,
  ProgramExercise,
  ProgramMeta,
  VoteValue,
} from "./types";

export const AVATAR_COLORS = [
  "#c2522d",
  "#1f6f54",
  "#2563eb",
  "#7c3aed",
  "#b45309",
  "#be185d",
] as const;

export const PHASE_OPTIONS: Array<{ id: ProfilePhase; label: string }> = [
  { id: "cut", label: "Cut" },
  { id: "recomp", label: "Recomp" },
  { id: "maintain", label: "Maintain" },
  { id: "strength", label: "Strength" },
];

export const PORTION_PRESETS = [0.75, 0.85, 1.0, 1.25] as const;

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

export function getProfileInitials(name: string | null | undefined, initials?: string): string {
  if (initials && initials.trim()) {
    return initials.trim().slice(0, 2).toUpperCase();
  }
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function getProgramName(
  programId: string | null | undefined,
  programs: ProgramMeta[]
): string {
  if (!programId) return "Training Plan";
  const match = programs.find((p) => p.id === programId);
  if (match?.name) return match.name;
  return programId
    .split(/[-_]+/)
    .map((part) => cap(part))
    .join(" ");
}

export function getMembers(
  ballot: Ballot | null,
  blueprint: BlueprintSummary | null,
  profiles: Profile[] = []
): HouseholdMember[] {
  const profileMap = new Map<string, Profile>();
  for (const p of profiles) {
    profileMap.set(p.id, p);
  }

  const raw = ballot?.members?.length ? ballot.members : blueprint?.members;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((m, idx) => {
      const id = m.id || String(m.name || "").toLowerCase();
      const matched = profileMap.get(id);
      const name = m.name || matched?.name || cap(id || "Member");
      return {
        id,
        name,
        initials: m.initials || matched?.initials || getProfileInitials(name),
        avatar_color:
          m.avatar_color ||
          matched?.avatar_color ||
          AVATAR_COLORS[idx % AVATAR_COLORS.length],
        portion: m.portion ?? matched?.nutrition?.portion ?? 1,
        role: m.role || matched?.role,
      };
    });
  }

  if (profiles.length > 0) {
    return profiles.map((p, idx) => ({
      id: p.id,
      name: p.name,
      initials: getProfileInitials(p.name, p.initials),
      avatar_color: p.avatar_color || AVATAR_COLORS[idx % AVATAR_COLORS.length],
      portion: p.nutrition?.portion ?? 1,
      role: p.role,
    }));
  }

  return [];
}

export function memberShortInitial(member: HouseholdMember): string {
  if (member.initials && member.initials.trim()) {
    return member.initials.trim().slice(0, 2).toUpperCase();
  }
  const name = member.name || "";
  return name ? name.charAt(0).toUpperCase() : "?";
}

export function getMealMacrosForProfile(
  meal: BallotMealSlot,
  profileId: string
): MacroValues | null {
  if (meal.member_nutrition && meal.member_nutrition[profileId]) {
    return meal.member_nutrition[profileId];
  }
  const per = meal.per_serving;
  if (!per || (per.kcal === undefined && per.protein === undefined)) {
    return null;
  }
  const mult =
    meal.portions && meal.portions[profileId] !== undefined ? Number(meal.portions[profileId]) : 1;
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

export function parseCsvTags(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
