import type { PantryStorage, ShoppingAisle } from '@repo/fond/contract/fond';

export const UNIT_ALIASES: Readonly<globalThis.Record<string, string>> = {
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  cup: 'cup',
  cups: 'cup',
  tbsp: 'tbsp',
  tsp: 'tsp',
  bag: 'bag',
  bags: 'bag',
  box: 'box',
  boxes: 'box',
  can: 'can',
  cans: 'can',
  pack: 'pack',
  packs: 'pack',
  tub: 'tub',
  tubs: 'tub',
  jar: 'jar',
  jars: 'jar',
  bottle: 'bottle',
  bottles: 'bottle',
  dozen: 'dozen',
  each: 'each',
  ct: 'each',
};

export const STORAGE_PREFIX: Readonly<globalThis.Record<string, PantryStorage>> = {
  freezer: 'freezer',
  frozen: 'freezer',
  fridge: 'fridge',
  refrigerator: 'fridge',
  pantry: 'pantry',
  counter: 'counter',
};

export const CONFLICT_MODIFIERS = new Set([
  'chips',
  'chip',
  'popcorn',
  'crackers',
  'cracker',
  'sauce',
  'mix',
  'dip',
  'dressing',
  'bar',
  'bars',
  'pretzels',
  'pretzel',
  'cookies',
  'cookie',
  'jerky',
  'nuggets',
  'fries',
  'soup',
  'juice',
  'powder',
  'paste',
  'syrup',
  'jam',
  'jelly',
  'pizza',
  'candy',
  'soda',
  'snacks',
  'snack',
  'cereal',
]);

export const FRIDGE_HINTS = new Set([
  'fresh',
  'milk',
  'yogurt',
  'cheese',
  'butter',
  'egg',
  'eggs',
  'chicken',
  'turkey',
  'beef',
  'shrimp',
  'salmon',
  'spinach',
  'blueberries',
  'strawberries',
  'broccoli',
]);

export const COUNTER_HINTS = new Set([
  'banana',
  'bananas',
  'avocado',
  'avocados',
  'tomato',
  'tomatoes',
]);
export const STOP_WORDS = new Set(['of', 'and', 'with', 'in', 'the', 'a', 'an', 'for', 'or']);

export const SHOPPING_AISLE_RULES: ReadonlyArray<
  readonly [aisle: ShoppingAisle, terms: ReadonlyArray<string>]
> = [
  ['frozen', ['frozen', 'freezer', 'ice cream', 'sorbet', 'edamame', 'popsicle']],
  [
    'pantry',
    [
      'peanut butter',
      'almond butter',
      'cashew butter',
      'coconut milk',
      'chicken broth',
      'beef broth',
      'bone broth',
      'olive oil',
      'avocado oil',
      'sesame oil',
      'soy sauce',
      'fish sauce',
      'hot sauce',
      'tomato paste',
      'tomato sauce',
      'pasta sauce',
      'protein powder',
      'tortilla chips',
      'potato chips',
    ],
  ],
  [
    'meat',
    'steak beef chicken turkey pork bacon sausage salmon shrimp tuna cod tilapia halibut fish lamb bison ribeye sirloin brisket chorizo ham prosciutto salami deli thigh thighs breast wings meatball meat seafood'.split(
      ' ',
    ),
  ],
  [
    'dairy',
    'milk yogurt cheese butter cream cottage kefir egg eggs mozzarella cheddar parmesan feta ricotta brie ghee skyr'.split(
      ' ',
    ),
  ],
  [
    'produce',
    'lime limes lemon lemons onion onions garlic avocado avocados banana bananas apple apples berry berries blueberry blueberries strawberry strawberries raspberry raspberries spinach kale lettuce arugula slaw cabbage broccoli cauliflower carrot carrots celery tomato tomatoes pepper peppers jalapeno cilantro parsley basil mint ginger potato potatoes cucumber zucchini squash mushroom mushrooms asparagus corn mango orange oranges grape grapes peach pear melon salad greens scallion scallions shallot radish produce'.split(
      ' ',
    ),
  ],
  [
    'bakery',
    'bread bagel bagels bun buns roll rolls tortilla tortillas pita naan croissant muffin muffins sourdough baguette brioche wrap wraps flatbread lavash ciabatta bakery'.split(
      ' ',
    ),
  ],
  [
    'pantry',
    'rice pasta noodle noodles oat oats quinoa bean beans lentil lentils chickpea chickpeas flour sugar honey syrup oil vinegar tamari sriracha salsa chimichurri sauce broth stock soup spice salt cumin paprika cinnamon nut nuts almond almonds walnut cashew chia flax coffee tea creatine cereal granola cracker crackers chip chips popcorn canned seasoning mayo mustard ketchup tahini marinara pesto dressing'.split(
      ' ',
    ),
  ],
];
