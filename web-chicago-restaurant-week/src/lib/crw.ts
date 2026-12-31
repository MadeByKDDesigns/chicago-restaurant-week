import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";

import {
  fmtWholeMoney,
  formatChecked,
  mealLabel,
  type AddOn,
  type Candidate,
  type Course,
  type Meal,
  type MenuItem,
  type OwnershipOption,
  type Restaurant,
  type Source,
} from "./data";

/**
 * Supabase data layer for Chicago Restaurant Week.
 *
 * Reads (never writes) the user's own Supabase project "Tracker" with the
 * publishable key. Restaurants are the crw-2027 participants; menus are
 * filtered to one event. The live event is "crw-2027" — append ?event=test
 * to preview test menus (remembered for the session).
 */
const RESTAURANTS_EVENT = "crw-2027";
const DEFAULT_MENU_EVENT = "crw-2027";

function resolveMenuEvent(): string {
  try {
    const param = new URLSearchParams(window.location.search).get("event");
    if (param) {
      sessionStorage.setItem("crw-event", param);
      return param;
    }
    return sessionStorage.getItem("crw-event") || DEFAULT_MENU_EVENT;
  } catch {
    return DEFAULT_MENU_EVENT;
  }
}

export const MENU_EVENT = typeof window !== "undefined" ? resolveMenuEvent() : DEFAULT_MENU_EVENT;

const supabaseUrl = import.meta.env.EXPO_PUBLIC_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

/**
 * Sign this device in anonymously (no account, no screen) so RLS can tell its
 * votes/confirmations apart. supabase-js persists the session on the device,
 * so the same person is recognized on later visits.
 */
let anonSessionPromise: Promise<void> | null = null;
export function ensureAnonSession(): Promise<void> {
  if (!supabase) return Promise.resolve();
  anonSessionPromise ??= (async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) console.warn("Anonymous sign-in failed:", error.message);
    }
  })();
  return anonSessionPromise;
}

export type CrwData = {
  restaurants: Restaurant[];
  /** Restaurants in the event with no scored menu yet (the vote list). */
  candidates: Candidate[];
  ownershipOptions: OwnershipOption[];
  rankedCount: number;
  totalCount: number;
  hasMenuData: boolean;
};

const EMPTY: CrwData = {
  restaurants: [],
  candidates: [],
  ownershipOptions: [],
  rankedCount: 0,
  totalCount: 0,
  hasMenuData: false,
};

/* ---------- small helpers ---------- */

const num = (v: unknown): number | null => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

const str = (v: unknown): string => (v == null ? "" : String(v));

const strArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x)).filter((x) => x.length > 0) : [];

/** Fetch all rows through a ranged query builder (PostgREST caps pages at 1000). */
async function fetchPaged<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const PAGE = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < PAGE) break;
  }
  return all;
}

type Row = Record<string, unknown>;

function mapSources(menu: Row): Source[] {
  const sources: Source[] = [];
  const rwUrl = str(menu.rw_source_url).trim();
  if (rwUrl) sources.push({ url: rwUrl, checked: formatChecked(menu.rw_source_verified as string | null) });
  const regular = Array.isArray(menu.regular_sources) ? (menu.regular_sources as Row[]) : [];
  for (const s of regular) {
    const url = str(s.url).trim();
    if (!url) continue;
    sources.push({ url, checked: formatChecked((s.verified ?? s.verified_on) as string | null) });
  }
  return sources;
}

function mapAddOns(menu: Row): AddOn[] {
  if (!Array.isArray(menu.add_ons)) return [];
  return (menu.add_ons as Row[])
    .map((a) => ({ name: str(a.name).trim(), price: num(a.price) ?? 0 }))
    .filter((a) => a.name.length > 0);
}

function mapItem(row: Row, isAverageMealPrice = false): MenuItem {
  const regularName = str(row.closest_regular_item).trim() || null;
  return {
    name: str(row.rw_item_name),
    description: str(row.description),
    dietaryTags: strArray(row.dietary_tags),
    regularName,
    regularDescription: regularName ? str(row.closest_regular_description) : null,
    regularPrice: num(row.comparison_price) ?? num(row.regular_price),
    // Average-meal-price menus have no per-dish originality; the chip is never shown.
    relationLabel: isAverageMealPrice
      ? ""
      : str(row.uniqueness_label_display).trim() || (regularName ? "Similar" : "Exclusive"),
    isTypicalDrinkPrice: str(row.price_basis).trim() === "typical_drink_price",
    categoryName: str(row.closest_regular_category).trim() || null,
    categoryAvgPrice: num(row.category_average_price),
  };
}

function mapMeal(menu: Row, items: Row[]): Meal {
  const price = num(menu.rw_price) ?? 0;
  const min = num(menu.a_la_carte_min);
  const max = num(menu.a_la_carte_max);
  const isAverageMealPrice = str(menu.comparison_basis).trim() === "average_meal_price";
  const aLaCarteAvg = num(menu.a_la_carte_avg);

  const courses: Course[] = [];
  const byName = new Map<string, Course>();
  for (const row of items) {
    const courseName = str(row.course).trim() || "Menu";
    let course = byName.get(courseName);
    if (!course) {
      course = { name: courseName, items: [] };
      byName.set(courseName, course);
      courses.push(course);
    }
    course.items.push(mapItem(row, isAverageMealPrice));
  }

  return {
    id: str(menu.menu_key),
    label: mealLabel(str(menu.meal_period), price),
    kind: str(menu.meal_period),
    price,
    // Average-meal-price menus compare against ONE typical price (a_la_carte_avg).
    regularRange: isAverageMealPrice
      ? aLaCarteAvg != null
        ? `~$${fmtWholeMoney(aLaCarteAvg)}`
        : ""
      : min != null && max != null
        ? `~$${fmtWholeMoney(min)}–$${fmtWholeMoney(max)}`
        : "",
    overallScore: num(menu.overall_score) ?? 0,
    savingsAvg: num(menu.savings_avg_amount),
    savingsMax: num(menu.savings_max_amount),
    avgOriginality: num(menu.avg_uniqueness_score),
    maxOriginality: num(menu.max_uniqueness_score),
    includesEstimates: menu.a_la_carte_includes_estimates === true,
    aLaCarteMin: min,
    aLaCarteAvg,
    aLaCarteMax: max,
    isPartial: menu.a_la_carte_total_is_partial === true,
    isAverageMealPrice,
    comparisonNote: str(menu.comparison_note).trim(),
    comparisonSourceName: str(menu.comparison_source_name).trim(),
    comparisonSourceUrl: str(menu.comparison_source_url).trim(),
    comparisonCheckedOn: str(menu.comparison_checked_on).trim(),
    originalityAvgRank: num(menu.originality_avg_rank),
    originalityMaxRank: num(menu.originality_max_rank),
    addOns: mapAddOns(menu),
    sources: mapSources(menu),
    courses,
  };
}

/* ---------- loader ---------- */

async function fetchCrw(): Promise<CrwData> {
  if (!supabase) return EMPTY;
  const db = supabase;

  const [restaurantRows, menuRows, ownershipRows] = await Promise.all([
    fetchPaged<Row>((from, to) =>
      db
        .from("crw_restaurants")
        .select("id,name,neighborhood,cuisine,cc_dietary,james_beard,ownership_display,ownership_groups")
        .eq("crw_event", RESTAURANTS_EVENT)
        .range(from, to),
    ),
    fetchPaged<Row>((from, to) =>
      db
        .from("crw_menus")
        .select(
          "menu_key,restaurant_id,meal_period,rw_price,overall_score,savings_avg_amount,savings_max_amount,avg_uniqueness_score,max_uniqueness_score,originality_avg_rank,originality_max_rank,a_la_carte_min,a_la_carte_avg,a_la_carte_max,a_la_carte_includes_estimates,a_la_carte_total_is_partial,comparison_basis,comparison_note,comparison_source_name,comparison_source_url,comparison_checked_on,add_ons,rw_source_url,rw_source_verified,regular_sources",
        )
        .eq("event", MENU_EVENT)
        .not("overall_score", "is", null)
        .range(from, to),
    ),
    fetchPaged<Row>((from, to) =>
      db
        .from("crw_ownership_options")
        .select("id,kind,display_label,group_id,sort_order")
        .order("sort_order", { ascending: true })
        .range(from, to),
    ),
  ]);

  // Dish items for the scored menus (chunked by menu_key).
  const menuKeys = menuRows.map((m) => str(m.menu_key)).filter(Boolean);
  const itemsByMenu = new Map<string, Row[]>();
  for (let i = 0; i < menuKeys.length; i += 40) {
    const chunk = menuKeys.slice(i, i + 40);
    const rows = await fetchPaged<Row>((from, to) =>
      db
        .from("crw_menu_items")
        .select("*")
        .in("menu_key", chunk)
        .order("position", { ascending: true })
        .range(from, to),
    );
    for (const row of rows) {
      const key = str(row.menu_key);
      const list = itemsByMenu.get(key) ?? [];
      list.push(row);
      itemsByMenu.set(key, list);
    }
  }

  const mealsByRestaurant = new Map<string, Meal[]>();
  for (const menu of menuRows) {
    const meal = mapMeal(menu, itemsByMenu.get(str(menu.menu_key)) ?? []);
    const rid = str(menu.restaurant_id);
    const list = mealsByRestaurant.get(rid) ?? [];
    list.push(meal);
    mealsByRestaurant.set(rid, list);
  }

  const restaurants: Restaurant[] = restaurantRows.map((row) => {
    const meals = (mealsByRestaurant.get(str(row.id)) ?? []).sort(
      (a, b) => b.overallScore - a.overallScore,
    );
    return {
      id: str(row.id),
      name: str(row.name),
      neighborhood: str(row.neighborhood),
      cuisine: strArray(row.cuisine),
      dietary: strArray(row.cc_dietary),
      ownership: strArray(row.ownership_display),
      ownershipGroups: strArray(row.ownership_groups),
      jamesBeard: row.james_beard === true,
      score: meals[0]?.overallScore ?? 0,
      meals,
    };
  });

  const rankedIds = new Set(restaurants.filter((r) => r.meals.length > 0).map((r) => r.id));
  const candidates: Candidate[] = restaurants
    .filter((r) => !rankedIds.has(r.id))
    .map((r) => ({
      slug: r.id,
      name: r.name,
      neighborhood: r.neighborhood,
      cuisine: r.cuisine.join(", "),
    }));

  return {
    restaurants,
    candidates,
    ownershipOptions: ownershipRows.map((row) => ({
      id: str(row.id),
      kind: str(row.kind),
      label: str(row.display_label),
      groupId: (row.group_id as string | null) ?? null,
      sortOrder: num(row.sort_order) ?? 0,
    })),
    rankedCount: rankedIds.size,
    totalCount: restaurantRows.length,
    hasMenuData: menuRows.length > 0,
  };
}

/** All Supabase restaurant data for the site, loaded once and cached. */
export function useCrwData() {
  const query = useQuery<CrwData>({
    queryKey: ["crw", MENU_EVENT],
    queryFn: fetchCrw,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return {
    ...query,
    data: query.data ?? EMPTY,
  };
}
