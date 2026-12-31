/**
 * Shared types for the Chicago Restaurant Week site.
 * Data now comes from Supabase (see src/lib/crw.ts); these types describe the
 * mapped shape the pages consume.
 */

export type Source = {
  url: string;
  /** Display label for the check date, e.g. "12.1.26". Empty when unknown. */
  checked: string;
};

export type MenuItem = {
  name: string;
  description: string;
  /** Raw dietary marker tags printed by the restaurant, e.g. "gluten_free". */
  dietaryTags: string[];
  regularName: string | null;
  regularDescription: string | null;
  /** Comparison price for the regular dish (portion-adjusted when applicable). */
  regularPrice: number | null;
  /** Display label precomputed in Supabase: "Same dish" | "Variation" | "Similar" | "Exclusive". */
  relationLabel: string;
  /** True when price_basis = 'typical_drink_price': a RW drink with no regular-menu
      counterpart; regularPrice then holds the typical drink price (comparison_price). */
  isTypicalDrinkPrice: boolean;
  /** For exclusive dishes: the regular-menu category they were priced against. */
  categoryName: string | null;
  categoryAvgPrice: number | null;
};

export type Course = {
  name: string;
  items: MenuItem[];
};

export type AddOn = { name: string; price: number };

export type Meal = {
  /** Supabase menu_key, used in the ?meal= URL param. */
  id: string;
  label: string;
  kind: string;
  price: number;
  /** "$57–$88" from the à la carte range, or "" when unknown. */
  regularRange: string;
  overallScore: number;
  savingsAvg: number | null;
  savingsMax: number | null;
  avgOriginality: number | null;
  maxOriginality: number | null;
  includesEstimates: boolean;
  aLaCarteMin: number | null;
  aLaCarteAvg: number | null;
  aLaCarteMax: number | null;
  isPartial: boolean;
  /** True for tasting-menu-only restaurants (comparison_basis = 'average_meal_price'):
      the whole RW menu is compared with ONE typical regular price, so there is no
      regular-menu column or per-dish originality — see comparisonNote. */
  isAverageMealPrice: boolean;
  comparisonNote: string;
  comparisonSourceName: string;
  comparisonSourceUrl: string;
  /** Raw ISO date from comparison_checked_on ("" when empty); format for display. */
  comparisonCheckedOn: string;
  /** Supabase originality ranks (null for average-meal-price menus). */
  originalityAvgRank: number | null;
  originalityMaxRank: number | null;
  addOns: AddOn[];
  sources: Source[];
  courses: Course[];
};

export type Restaurant = {
  id: string;
  name: string;
  neighborhood: string;
  cuisine: string[];
  /** Restaurant-level Choose Chicago dietary flags (the Rankings "Dietary options" column). */
  dietary: string[];
  /** Display ownership badges, already renamed/ordered in Supabase. */
  ownership: string[];
  /** Ownership group ids (e.g. "minority") for filter matching. */
  ownershipGroups: string[];
  jamesBeard: boolean;
  /** Best overall_score across this restaurant's scored menus (0 when none). */
  score: number;
  /** Scored menus only (overall_score not null), best score first. */
  meals: Meal[];
};

export type Candidate = {
  slug: string;
  name: string;
  neighborhood: string;
  cuisine: string;
};

export type OwnershipOption = {
  id: string;
  kind: "group" | "label" | string;
  label: string;
  groupId: string | null;
  sortOrder: number;
};

export const EVENT = {
  name: "Chicago Restaurant Week",
  start: "2027-01-22",
  end: "2027-02-07",
  label: "Jan 22 – Feb 7, 2027",
  /** Fallback total before Supabase data loads; pages prefer the live count. */
  totalCount: 550,
};

/** A restaurant is rankable once it has at least one scored Restaurant Week menu. */
export const hasRankableMenu = (r: Restaurant) => r.meals.length > 0;

/** Rounded to the nearest 25¢: 32 → "32", 32.25 → "32.25", 29.33 → "29.25" (no currency sign). */
export function fmtMoney(n: number): string {
  const rounded = Math.round(n * 4) / 4;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

/** Rounded to the nearest whole dollar: 29.75 → "30", 44.25 → "44" (no currency sign). Used for the regular-menu price range. */
export function fmtWholeMoney(n: number): string {
  return String(Math.round(n));
}

/** Exact price to the cent, always two decimals: 5 → "5.00", 5.6 → "5.60", 5.99 → "5.99" (no currency sign). */
export function fmtPrice(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

/** Signed savings display: "~$15", "~-$6", "$0.69", or "—" when unknown. */
export function fmtSavings(n: number | null, includesEstimates: boolean): string {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n < 0 && Math.round(Math.abs(n) * 4) > 0 ? "-" : "";
  return `${includesEstimates ? "~" : ""}${sign}$${fmtMoney(Math.abs(n))}`;
}

/** "lunch" → "Lunch", "dinner" + 60 → "$60 Dinner". */
export function mealLabel(mealPeriod: string, rwPrice: number): string {
  const kind = mealPeriod.trim().toLowerCase();
  const pretty = kind ? kind[0]!.toUpperCase() + kind.slice(1) : kind;
  return kind === "dinner" ? `$${fmtMoney(rwPrice)} Dinner` : pretty;
}

/** "2026-12-01" → "12.1.26"; unparseable values pass through unchanged. */
export function formatChecked(iso: string | null | undefined): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[2])}.${Number(m[3])}.${m[1]!.slice(2)}`;
}

const DIETARY_TAG_LABELS: Record<string, string> = {
  gluten_free: "Gluten-free",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  dairy_free: "Dairy-free",
  pescatarian: "Pescatarian",
};

/** "gluten_free" → "Gluten-free"; unknown tags get underscores spaced and capitalized. */
export function dietaryTagLabel(tag: string): string {
  const known = DIETARY_TAG_LABELS[tag];
  if (known) return known;
  const spaced = tag.replace(/_/g, " ").trim();
  return spaced ? spaced[0]!.toUpperCase() + spaced.slice(1) : spaced;
}

/* ---------- Showcase awards ---------- */

export type Award = {
  id: string;
  title: string;
  restaurant: Restaurant;
  mealId: string;
  /** Short reason line, e.g. "82% original dishes". */
  detail: string;
};

const bestMealValue = (r: Restaurant, key: "avgOriginality" | "savingsAvg"): number | null => {
  const vals = r.meals.map((m) => m[key]).filter((v): v is number => v != null);
  return vals.length ? Math.max(...vals) : null;
};

/** Best restaurant by `value`, preferring one that hasn't already won an award. */
function pick(
  list: Restaurant[],
  value: (r: Restaurant) => number,
  taken: Set<string>,
): Restaurant | undefined {
  const sorted = [...list].sort((a, b) => value(b) - value(a) || b.score - a.score);
  const winner = sorted.find((r) => !taken.has(r.id)) ?? sorted[0];
  if (winner) taken.add(winner.id);
  return winner;
}

/** Category winners, computed from the restaurant data so they update as menus are added. */
export function getAwards(restaurants: Restaurant[]): Award[] {
  const ranked = restaurants.filter(hasRankableMenu);
  if (ranked.length === 0) return [];
  const awards: (Award | null)[] = [];
  const taken = new Set<string>();

  const mealFor = (r: Restaurant, key: "avgOriginality" | "savingsAvg") =>
    [...r.meals].sort(
      (a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity) || b.overallScore - a.overallScore,
    )[0]!;

  const original = pick(
    ranked.filter((r) => bestMealValue(r, "avgOriginality") != null),
    (r) => bestMealValue(r, "avgOriginality") ?? -Infinity,
    taken,
  );
  awards.push(
    original
      ? {
          id: "original",
          title: "Most original menu",
          restaurant: original,
          mealId: mealFor(original, "avgOriginality").id,
          detail: `${Math.round(bestMealValue(original, "avgOriginality")!)}% original dishes`,
        }
      : null,
  );

  const veg = pick(
    ranked.filter((r) => r.dietary.some((d) => /vegetarian|vegan/i.test(d))),
    (r) => r.score,
    taken,
  );
  awards.push(
    veg
      ? {
          id: "vegetarian",
          title: "Best vegetarian",
          restaurant: veg,
          mealId: veg.meals[0]!.id,
          detail: veg.dietary.filter((d) => /vegetarian|vegan/i.test(d)).join(" · ") + ` · Score ${Math.round(veg.score)}`,
        }
      : null,
  );

  const minority = pick(
    ranked.filter((r) => r.ownership.length > 0),
    (r) => r.score,
    taken,
  );
  awards.push(
    minority
      ? {
          id: "minority-owned",
          title: "Best minority-owned",
          restaurant: minority,
          mealId: minority.meals[0]!.id,
          detail: minority.ownership.slice(0, 2).join(" · "),
        }
      : null,
  );

  const value = pick(
    ranked.filter((r) => (bestMealValue(r, "savingsAvg") ?? -Infinity) > 0),
    (r) => bestMealValue(r, "savingsAvg") ?? -Infinity,
    taken,
  );
  awards.push(
    value
      ? {
          id: "savings",
          title: "Biggest savings",
          restaurant: value,
          mealId: mealFor(value, "savingsAvg").id,
          detail: `Save ${fmtSavings(bestMealValue(value, "savingsAvg"), mealFor(value, "savingsAvg").includesEstimates)} per person`,
        }
      : null,
  );

  return awards.filter((a): a is Award => a !== null);
}
