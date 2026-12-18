import {
  FuseItCandySpriteId,
  FuseItCompoundPair,
  FuseItThemeId,
  FuseItThemePack,
  FuseItTierSpec,
} from './types.js';

export const FUSEIT_TIER_SPRITES: FuseItCandySpriteId[] = [
  'candy-1-drop',
  'candy-2-mint',
  'candy-3-gummy',
  'candy-4-tart',
  'candy-5-bonbon',
  'candy-6-donut',
  'candy-7-cake',
  'candy-8-feast',
];

export const FUSEIT_TIER_RADII = [20, 25, 30, 36, 42, 49, 56, 63] as const;
export const FUSEIT_TIER_COLORS = [
  '#22d3ee',
  '#22c55e',
  '#84cc16',
  '#f472b6',
  '#9333ea',
  '#f97316',
  '#ec4899',
  '#facc15',
] as const;
export const FUSEIT_TIER_POINTS = [10, 25, 50, 100, 200, 400, 800, 1600] as const;

function buildTiers(words: [string, string, string, string, string, string, string, string]): FuseItTierSpec[] {
  return words.map((word, idx) => ({
    tier: idx,
    word,
    spriteId: FUSEIT_TIER_SPRITES[idx],
    radius: FUSEIT_TIER_RADII[idx],
    color: FUSEIT_TIER_COLORS[idx],
    pts: FUSEIT_TIER_POINTS[idx],
  }));
}

export const FUSEIT_THEMES: Record<FuseItThemeId, FuseItThemePack> = {
  candy_shop: {
    id: 'candy_shop',
    name: 'Candy Shop',
    subtitle: 'Classic Sugar & Treats',
    accentColor: '#f472b6',
    tiers: buildTiers(['SUGAR', 'MINT', 'GUMMY', 'TART', 'BONBON', 'DONUT', 'CAKE', 'FEAST']),
  },
  berry_bakery: {
    id: 'berry_bakery',
    name: 'Candy Shop',
    subtitle: 'Classic Sugar & Treats',
    accentColor: '#f472b6',
    tiers: buildTiers(['SUGAR', 'MINT', 'GUMMY', 'TART', 'BONBON', 'DONUT', 'CAKE', 'FEAST']),
  },
  choco_factory: {
    id: 'choco_factory',
    name: 'Candy Shop',
    subtitle: 'Classic Sugar & Treats',
    accentColor: '#f472b6',
    tiers: buildTiers(['SUGAR', 'MINT', 'GUMMY', 'TART', 'BONBON', 'DONUT', 'CAKE', 'FEAST']),
  },
  soda_parlor: {
    id: 'soda_parlor',
    name: 'Candy Shop',
    subtitle: 'Classic Sugar & Treats',
    accentColor: '#f472b6',
    tiers: buildTiers(['SUGAR', 'MINT', 'GUMMY', 'TART', 'BONBON', 'DONUT', 'CAKE', 'FEAST']),
  },
};

export const FUSEIT_THEME_LIST: FuseItThemePack[] = [FUSEIT_THEMES.candy_shop];

export const FUSEIT_COMPOUND_PAIRS: FuseItCompoundPair[] = [
  { id: 'cupcake', a: 'CUP', b: 'CAKE', result: 'CUPCAKE', colorA: '#f97316', colorB: '#ec4899', spriteA: 'compounds/root-cup', spriteB: 'candy-7-cake', resultSprite: 'compounds/res-cupcake', pts: 250 },
  { id: 'milkshake', a: 'MILK', b: 'SHAKE', result: 'MILKSHAKE', colorA: '#38bdf8', colorB: '#9333ea', spriteA: 'compounds/root-milk', spriteB: 'compounds/root-shake', resultSprite: 'compounds/res-milkshake', pts: 250 },
  { id: 'gumdrop', a: 'GUM', b: 'DROP', result: 'GUMDROP', colorA: '#f472b6', colorB: '#22d3ee', spriteA: 'compounds/root-gum', spriteB: 'compounds/root-drop', resultSprite: 'compounds/res-gumdrop', pts: 250 },
  { id: 'jellybean', a: 'JELLY', b: 'BEAN', result: 'JELLYBEAN', colorA: '#fb7185', colorB: '#22c55e', spriteA: 'compounds/root-jelly', spriteB: 'compounds/root-bean', resultSprite: 'compounds/res-jellybean', pts: 250 },
  { id: 'pancake', a: 'PAN', b: 'CAKE', result: 'PANCAKE', colorA: '#f59e0b', colorB: '#f472b6', spriteA: 'compounds/root-pan', spriteB: 'candy-7-cake', resultSprite: 'compounds/res-pancake', pts: 250 },
  { id: 'honeycomb', a: 'HONEY', b: 'COMB', result: 'HONEYCOMB', colorA: '#facc15', colorB: '#f97316', spriteA: 'compounds/root-honey', spriteB: 'compounds/root-comb', resultSprite: 'compounds/res-honeycomb', pts: 250 },
  { id: 'candycane', a: 'CANDY', b: 'CANE', result: 'CANDYCANE', colorA: '#9333ea', colorB: '#ef4444', spriteA: 'compounds/root-candy', spriteB: 'compounds/root-cane', resultSprite: 'compounds/res-candycane', pts: 250 },
  { id: 'strawberry', a: 'STRAW', b: 'BERRY', result: 'STRAWBERRY', colorA: '#f472b6', colorB: '#ef4444', spriteA: 'compounds/root-straw', spriteB: 'compounds/root-berry', resultSprite: 'compounds/res-strawberry', pts: 250 },
  { id: 'snowcone', a: 'SNOW', b: 'CONE', result: 'SNOWCONE', colorA: '#38bdf8', colorB: '#f59e0b', spriteA: 'compounds/root-snow', spriteB: 'compounds/root-cone', resultSprite: 'compounds/res-snowcone', pts: 250 },
  { id: 'icecream', a: 'ICE', b: 'CREAM', result: 'ICECREAM', colorA: '#22d3ee', colorB: '#fbcfe8', spriteA: 'compounds/root-ice', spriteB: 'compounds/root-cream', resultSprite: 'compounds/res-icecream', pts: 250 },
  { id: 'popcorn', a: 'POP', b: 'CORN', result: 'POPCORN', colorA: '#ec4899', colorB: '#facc15', spriteA: 'compounds/root-pop', spriteB: 'compounds/root-corn', resultSprite: 'compounds/res-popcorn', pts: 250 },
  { id: 'moonpie', a: 'MOON', b: 'PIE', result: 'MOONPIE', colorA: '#facc15', colorB: '#f97316', spriteA: 'compounds/root-moon', spriteB: 'compounds/root-pie', resultSprite: 'compounds/res-moonpie', pts: 250 },
];

export const FUSEIT_COMPOUND_BY_ID: Record<string, FuseItCompoundPair> = Object.fromEntries(
  FUSEIT_COMPOUND_PAIRS.map((p) => [p.id, p])
);

export function getFuseItTheme(themeId: FuseItThemeId): FuseItThemePack {
  return FUSEIT_THEMES[themeId] ?? FUSEIT_THEMES.candy_shop;
}

export function getCompoundPairsByIds(ids?: string[]): FuseItCompoundPair[] {
  if (!ids || ids.length === 0) return FUSEIT_COMPOUND_PAIRS.slice(0, 4);
  const resolved = ids.map((id) => FUSEIT_COMPOUND_BY_ID[id]).filter(Boolean);
  return resolved.length > 0 ? resolved : FUSEIT_COMPOUND_PAIRS.slice(0, 4);
}
