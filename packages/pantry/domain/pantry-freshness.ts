export type FreshnessStatus = "fresh" | "use_soon" | "expired" | "unknown";

const shelfLifeDaysByCategory: Record<string, number> = {
  "produce.leafy": 5,
};

const useSoonWindowMs = 2 * 24 * 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;

export const estimateExpirationForPantryItem = (
  category: string | null | undefined,
  eventTime: Date,
): Date | null => {
  if (!category) {
    return null;
  }

  const shelfLifeDays = shelfLifeDaysByCategory[category];
  if (shelfLifeDays === undefined) {
    return null;
  }

  return new Date(eventTime.getTime() + shelfLifeDays * dayMs);
};

export const freshnessStatusFor = (
  estimatedExpirationAt: Date | null | undefined,
  now: Date,
): FreshnessStatus => {
  if (!estimatedExpirationAt) {
    return "unknown";
  }

  const remainingMs = estimatedExpirationAt.getTime() - now.getTime();
  if (remainingMs < 0) {
    return "expired";
  }

  if (remainingMs <= useSoonWindowMs) {
    return "use_soon";
  }

  return "fresh";
};
