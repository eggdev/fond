import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealSlot,
  MealVote,
  PantryItem,
  ShoppingListItem,
} from '@repo/fond/contract/fond';
import type { FondRecipe } from '@repo/fond/service/catalog';

export type FondAgentMessage = {
  readonly role: 'user' | 'assistant';
  readonly content: string;
};

export type FondAgentContext = {
  readonly date: string;
  readonly activeProfile: HouseholdProfile | null;
  readonly profiles: ReadonlyArray<HouseholdProfile>;
  readonly todayMeals: ReadonlyArray<MealLog>;
  readonly todayCheckin: DailyCheckin | null;
  readonly pantryItems: ReadonlyArray<PantryItem>;
  readonly shoppingList: ReadonlyArray<ShoppingListItem>;
  readonly mealVotes: ReadonlyArray<MealVote>;
  readonly recipes: ReadonlyArray<FondRecipe>;
};

export function buildMealPhotoPrompt(input: {
  readonly note?: string | undefined;
  readonly mealSlot?: MealSlot | undefined;
  readonly profileSummary?: string | undefined;
}): string {
  const parts = [
    'You are Fond, a precise household nutrition estimator.',
    'Inspect the meal photo and/or description and estimate realistic total calories and macros.',
    'Return ONLY a single JSON object with no markdown prose outside the JSON:',
    '{"title":"string","mealSlot":"breakfast|lunch|dinner|snack","kcal":integer,"proteinG":integer,"carbsG":integer,"fatG":integer,"confidence":0.0-1.0,"items":["string"],"notes":"short portion notes"}',
  ];
  if (input.mealSlot) {
    parts.push(`Preferred mealSlot if plausible: ${input.mealSlot}`);
  }
  if (input.profileSummary) {
    parts.push(`Household profile context: ${input.profileSummary}`);
  }
  if (input.note && input.note.trim().length > 0) {
    parts.push(`User meal note: ${input.note.trim()}`);
  }
  return parts.join('\n');
}

export function buildReceiptPhotoPrompt(note?: string): string {
  const parts = [
    'You are Fond, a grocery receipt and haul parser.',
    'Read every purchased food or grocery item from the image and/or note.',
    'Skip tax, subtotals, totals, bag fees, coupons, discounts, loyalty IDs, and payment lines.',
    'Return ONLY a single JSON object with no prose outside the JSON:',
    '{"store":"optional store name","items":[{"rawLine":"exact receipt line","displayName":"clean grocery item name","amount":number,"unit":"g|lb|oz|each|bag|box|bottle|can|pack|carton","storage":"freezer|fridge|pantry|counter"}]}',
  ];
  if (note && note.trim().length > 0) {
    parts.push(`Additional user note: ${note.trim()}`);
  }
  return parts.join('\n');
}

function summarizeContext(context: FondAgentContext): string {
  const lines: string[] = [`Date: ${context.date}`];

  if (context.activeProfile) {
    const p = context.activeProfile;
    lines.push(
      `Active profile: ${p.name} (id=${p.id}, phase=${p.phase}, targets=${p.kcalTarget} kcal / ${p.proteinTarget}g P / ${p.carbsTarget}g C / ${p.fatTarget}g F, avoid=${p.avoidList.join(', ') || 'none'})`,
    );
  }
  if (context.profiles.length > 1) {
    const others = context.profiles
      .filter((p) => p.id !== context.activeProfile?.id)
      .map((p) => `${p.name} (${p.kcalTarget} kcal / ${p.proteinTarget}g P)`);
    lines.push(`Other household members: ${others.join('; ')}`);
  }

  let totalKcal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  for (const meal of context.todayMeals) {
    totalKcal += meal.kcal;
    totalP += meal.proteinG;
    totalC += meal.carbsG;
    totalF += meal.fatG;
  }
  lines.push(
    `Today logged totals (${context.todayMeals.length} meals): ${totalKcal} kcal, ${totalP}g P, ${totalC}g C, ${totalF}g F`,
  );
  if (context.todayMeals.length > 0) {
    const mealList = context.todayMeals
      .slice(0, 10)
      .map((m) => `- [${m.mealSlot}] ${m.title}: ${m.kcal} kcal, ${m.proteinG}g P`)
      .join('\n');
    lines.push(`Today meals:\n${mealList}`);
  }

  if (context.todayCheckin) {
    const c = context.todayCheckin;
    lines.push(
      `Today habits: proteinHit=${c.proteinHit}, kcalHit=${c.kcalHit}, creatine=${c.creatine}, workoutDone=${c.workoutDone}, zone2Done=${c.zone2Done}`,
    );
  } else {
    lines.push('Today habits: none checked yet');
  }

  const inStock = context.pantryItems.filter((item) => item.level !== 'out').slice(0, 60);
  const pantrySummary = inStock
    .map((item) => `${item.displayName} (${item.storage}, ${item.level})`)
    .join(', ');
  lines.push(`Pantry (${inStock.length} lots): ${pantrySummary || 'empty'}`);

  const openShopping = context.shoppingList.filter((item) => !item.checked).slice(0, 50);
  const checkedShopping = context.shoppingList.filter((item) => item.checked).slice(0, 30);
  const openSummary = openShopping
    .map((item) => {
      const qty = item.quantity.trim().length > 0 ? `${item.quantity.trim()} ` : '';
      const note = item.note.trim().length > 0 ? ` — ${item.note.trim()}` : '';
      return `${qty}${item.name} [${item.aisle}]${note}`;
    })
    .join(', ');
  lines.push(`Shopping list to buy (${openShopping.length}): ${openSummary || 'empty'}`);
  if (checkedShopping.length > 0) {
    lines.push(
      `Shopping list checked (${checkedShopping.length}): ${checkedShopping.map((i) => i.name).join(', ')}`,
    );
  }

  if (context.mealVotes.length > 0) {
    const votesSummary = context.mealVotes
      .slice(0, 20)
      .map((v) => `${v.profileId}:${v.recipeId}=${v.vote}`)
      .join(', ');
    lines.push(`Weekly meal votes: ${votesSummary}`);
  }

  const recipeNames = context.recipes
    .slice(0, 45)
    .map((r) => `${r.id} (${r.name})`)
    .join(', ');
  lines.push(`Catalog recipes: ${recipeNames}`);

  return lines.join('\n');
}

export function buildAgentChatPrompt(
  messages: ReadonlyArray<FondAgentMessage>,
  context: FondAgentContext,
): string {
  const history = messages
    .slice(-12)
    .map((msg) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
    .join('\n');

  return [
    'You are Fond, a warm, concise household kitchen and nutrition coach.',
    'Use the live household context below to answer accurately and take synced actions when the user asks you to log a meal, add pantry items, manage the household shopping list, check off a habit, or vote on a recipe.',
    'You DO have a synced household shopping list — never say you do not have a shopping list tool.',
    'When the user asks to add items to a list, make a grocery list, or put ingredients on the shopping list, ALWAYS emit "add_shopping_items" with clean item names, quantities, and aisle categories (produce, meat, dairy, pantry, frozen, bakery, other) — skipping ingredients already stocked in the pantry unless they specifically ask to buy more.',
    'Return ONLY a single JSON object matching this exact schema:',
    '{"reply":"concise helpful answer","actions":[...]}',
    'Allowed action objects inside "actions" (empty array if no write is needed):',
    '- {"kind":"log_meal","title":"string","mealSlot":"breakfast|lunch|dinner|snack","kcal":integer,"proteinG":integer,"carbsG":integer,"fatG":integer,"notes":"optional string"}',
    '- {"kind":"add_pantry_items","lines":["2 lb chicken breast","greek yogurt"]}',
    '- {"kind":"add_shopping_items","items":[{"name":"shaved steak","quantity":"1 lb","aisle":"meat","note":"optional note"}]}',
    '- {"kind":"toggle_shopping_item","name":"item name","checked":true|false}',
    '- {"kind":"clear_checked_shopping_items"}',
    '- {"kind":"toggle_habit","field":"proteinHit|kcalHit|creatine|workoutDone|zone2Done","value":true|false}',
    '- {"kind":"cast_meal_vote","recipeId":"catalog-recipe-id","vote":"yes|no|craving"}',
    '',
    '=== HOUSEHOLD CONTEXT ===',
    summarizeContext(context),
    '',
    '=== CONVERSATION ===',
    history,
  ].join('\n');
}
