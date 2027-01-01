import { ArrowDown, Check, ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { ScoreRing } from "@/components/ScoreRing";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InfoTip } from "@/components/InfoTip";
import { useCrwData } from "@/lib/crw";
import { fmtMoney, fmtSavings, type Meal, type OwnershipOption, type Restaurant } from "@/lib/data";
import { cn } from "@/lib/utils";

type SortKey = "both" | "savings" | "originality";
type Mode = "avg" | "max";
type FilterKey = "neighborhood" | "cuisine" | "dietary" | "ownership" | "meal";

const DISCLAIMER =
  "All comparisons are rough estimates; they do not account for variables like differences in portion sizes unless serving sizes are explicitly listed on both menus. Prices do not include tax, tip, or additional charges and add-ons -- please factor these costs into your budget and remember to tip your service workers generously!";

const SORT_LABELS: Record<SortKey, string> = {
  both: "Savings & Originality",
  savings: "Savings",
  originality: "Originality",
};

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "neighborhood", label: "Neighborhood" },
  { key: "cuisine", label: "Cuisine" },
  { key: "dietary", label: "Dietary" },
  { key: "ownership", label: "Ownership" },
  { key: "meal", label: "Meal" },
];

const savingsOf = (m: Meal, mode: Mode): number | null => (mode === "avg" ? m.savingsAvg : m.savingsMax);

/** Meal name without its price for the restaurant cell, e.g. "Dinner" / "Brunch" (label is "$60 Dinner"). */
const mealNameOf = (m: Meal): string => {
  const kind = m.kind.trim();
  if (kind) return kind[0]!.toUpperCase() + kind.slice(1);
  return m.label.replace(/^\$[\d.,]+\s*/, "");
};
const originalityOf = (m: Meal, mode: Mode): number | null => (mode === "avg" ? m.avgOriginality : m.maxOriginality);

/** Ticking an ownership group ticks every label in it (and unticking clears them). */
function expandOwnershipSelection(next: string[], prev: string[], options: OwnershipOption[]): string[] {
  let out = [...next];
  for (const a of next.filter((x) => !prev.includes(x))) {
    const opt = options.find((o) => o.label === a);
    if (opt?.kind === "group") {
      const gid = opt.id.replace(/^group:/, "");
      out = [...new Set([...out, ...options.filter((o) => o.kind === "label" && o.groupId === gid).map((o) => o.label)])];
    }
  }
  for (const r of prev.filter((x) => !next.includes(x))) {
    const opt = options.find((o) => o.label === r);
    if (opt?.kind === "group") {
      const gid = opt.id.replace(/^group:/, "");
      const glabels = options.filter((o) => o.kind === "label" && o.groupId === gid).map((o) => o.label);
      out = out.filter((x) => !glabels.includes(x));
    }
  }
  return out;
}

function FilterPill({
  label,
  options,
  selected,
  onChange,
  fullWidth = false,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  fullWidth?: boolean;
}) {
  const active = selected.length > 0;
  const [panelOpen, setPanelOpen] = useState(false);

  // In the sidebar the dropdown opens inline (accordion): the options take
  // flow space at full width and push everything below them down, instead of
  // floating over it as a popover.
  if (fullWidth) {
    return (
      <div>
        <button
          type="button"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((v) => !v)}
          className={cn(
            "flex h-12 w-full items-center gap-2 whitespace-nowrap rounded-2xl border-2 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/30 focus-visible:border-ink/40",
            active && "border-ink bg-ink text-white hover:border-ink",
            panelOpen && !active && "border-ink/40",
          )}
        >
          {label}
          {active && <span className="tabular rounded-full bg-white/20 px-1.5 text-[13px]">{selected.length}</span>}
          <ChevronDown className={cn("ml-auto h-4 w-4 shrink-0 transition-transform", panelOpen && "rotate-180")} strokeWidth={3} />
        </button>
        {panelOpen && (
          <div className="mt-2 flex max-h-[min(42vh,360px)] w-full flex-col rounded-xl border bg-white p-1.5 shadow-[0_2px_16px_-8px_rgba(10,16,48,0.25)]">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {options.map((o) => {
                const checked = selected.includes(o);
                return (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => onChange(checked ? selected.filter((x) => x !== o) : [...selected, o])}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left text-[15px] leading-snug text-ink hover:bg-muted"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-2",
                        checked ? "border-ink bg-ink text-white" : "border-ink/30 bg-white text-transparent",
                      )}
                    >
                      <Check className="h-3 w-3" strokeWidth={3.5} />
                    </span>
                    <span className="[overflow-wrap:anywhere]">{o}</span>
                  </button>
                );
              })}
            </div>
            {active && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full shrink-0 border-t px-2 py-2 text-left text-[14px] font-semibold text-slate hover:bg-muted"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/30 focus-visible:border-ink/40 data-[state=open]:border-ink/40",
          active && "border-ink bg-ink text-white hover:border-ink",
          fullWidth && "w-full justify-between",
        )}
      >
        {label}
        {active && <span className="tabular rounded-full bg-white/20 px-1.5 text-[13px]">{selected.length}</span>}
        <ChevronDown className="h-4 w-4" strokeWidth={3} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        collisionPadding={16}
        className="flex max-h-[var(--radix-dropdown-menu-content-available-height,80vh)] w-max min-w-[220px] max-w-[calc(100vw-2rem)] flex-col rounded-xl p-1.5"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {options.map((o) => (
            <DropdownMenuCheckboxItem
              key={o}
              checked={selected.includes(o)}
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={(on) => onChange(on ? [...selected, o] : selected.filter((s) => s !== o))}
              className="rounded-lg py-2 text-[15px] [overflow-wrap:anywhere]"
            >
              {o}
            </DropdownMenuCheckboxItem>
          ))}
        </div>
        {active && (
          <>
            <DropdownMenuSeparator />
            <button
              type="button"
              onClick={() => onChange([])}
              className="w-full rounded-lg px-2 py-2 text-left text-[14px] font-semibold text-slate hover:bg-muted"
            >
              Clear
            </button>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Sort dropdown; the mobile bar instance drops the "Sort by:" prefix. */
function SortDropdown({
  sort,
  onChange,
  withPrefix,
}: {
  sort: SortKey;
  onChange: (v: SortKey) => void;
  withPrefix: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-ink/20 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/40">
        {withPrefix ? `Sort by: ${SORT_LABELS[sort]}` : SORT_LABELS[sort]}
        <ChevronDown className="h-4 w-4" strokeWidth={3} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[240px] rounded-xl p-1.5">
        <DropdownMenuRadioGroup value={sort} onValueChange={(v) => onChange(v as SortKey)}>
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <DropdownMenuRadioItem key={k} value={k} className="rounded-lg py-2 text-[15px]">
              {SORT_LABELS[k]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Average / Maximize segmented toggle; fullWidth stretches it across the sidebar. */
function ModeToggle({
  mode,
  onModeChange,
  sort,
  fullWidth = false,
}: {
  mode: Mode;
  onModeChange: (m: Mode) => void;
  sort: SortKey;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-12 items-center rounded-2xl bg-track p-1 transition-opacity",
        fullWidth ? "w-full flex-1" : "shrink-0",
        sort === "both" && "opacity-55",
      )}
      role="radiogroup"
      aria-label="Savings mode"
      aria-disabled={sort === "both"}
    >
      {(["avg", "max"] as Mode[]).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          disabled={sort === "both"}
          onClick={() => onModeChange(m)}
          className={cn(
            "h-full rounded-xl text-[16px] font-bold transition-all",
            fullWidth ? "flex-1 px-2" : "px-5",
            mode === m ? "bg-violet text-white shadow-sm" : "text-ink/80 hover:text-ink",
            sort === "both" && "cursor-not-allowed",
          )}
        >
          {m === "avg" ? "Average" : "Maximize"}
        </button>
      ))}
    </div>
  );
}

/** Sort by + Average/Maximize as they appear at the top of the filters sidebar:
    the sort dropdown expands inline (accordion) at full width. */
function SidebarSortControls({
  sort,
  onSortChange,
  modeToggle,
  info,
}: {
  sort: SortKey;
  onSortChange: (v: SortKey) => void;
  modeToggle: ReactNode;
  info: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex h-12 w-full items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-ink/20 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/40"
        >
          {`Sort by: ${SORT_LABELS[sort]}`}
          <ChevronDown className={cn("ml-auto h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} strokeWidth={3} />
        </button>
        {open && (
          <div className="mt-2 w-full rounded-xl border bg-white p-1.5 shadow-[0_2px_16px_-8px_rgba(10,16,48,0.25)]">
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => {
              const selected = sort === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onSortChange(k);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[15px] text-ink hover:bg-muted",
                    selected && "bg-muted font-bold",
                  )}
                >
                  <span className={cn("flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2", selected ? "border-ink" : "border-ink/30")}>
                    <span className={cn("h-2 w-2 rounded-full bg-ink", !selected && "invisible")} />
                  </span>
                  {SORT_LABELS[k]}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {modeToggle}
        {info}
      </div>
    </div>
  );
}

/** The filter dropdowns as a vertical stack, used inside the sidebar/panel. */
function FilterSidebarContent({
  filterOptions,
  filters,
  onFilterChange,
  jamesBeardOnly,
  onToggleAwards,
  anyFilter,
  onClear,
  sortControls,
}: {
  filterOptions: Record<FilterKey, string[]>;
  filters: Record<FilterKey, string[]>;
  onFilterChange: (key: FilterKey, next: string[]) => void;
  jamesBeardOnly: boolean;
  onToggleAwards: () => void;
  anyFilter: boolean;
  onClear: () => void;
  sortControls: ReactNode;
}) {
  return (
    <div className="space-y-3">
      {sortControls}
      {FILTERS.map(({ key, label }) => (
        <FilterPill
          key={key}
          label={label}
          options={filterOptions[key]}
          selected={filters[key]}
          onChange={(next) => onFilterChange(key, next)}
          fullWidth
        />
      ))}
      <button
        type="button"
        aria-pressed={jamesBeardOnly}
        onClick={onToggleAwards}
        className={cn(
          "flex h-12 w-full items-center gap-2 rounded-2xl border-2 bg-white px-4 text-left text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/30",
          jamesBeardOnly && "border-ink bg-ink text-white hover:border-ink",
        )}
      >
        James Beard Nominee or Winner
      </button>
      {anyFilter && (
        <button
          type="button"
          onClick={onClear}
          className="flex h-12 items-center gap-1.5 rounded-2xl px-3 text-[15px] font-semibold text-slate hover:text-ink lg:hidden"
        >
          <X className="h-4 w-4" /> Clear filters
        </button>
      )}
    </div>
  );
}

function Bar({ value, max, tone }: { value: number; max: number; tone: "savings" | "violet" }) {
  return (
    <div className="mt-2 h-3 w-full max-w-[min(220px,18vw)] overflow-hidden rounded-full bg-track">
      <div
        className={cn("h-full rounded-full transition-[width] duration-700", tone === "savings" ? "bg-savings" : "bg-violet")}
        style={{ width: value > 0 ? `${Math.max(4, (value / Math.max(1, max)) * 100)}%` : "0%" }}
      />
    </div>
  );
}

/** Marks the column the current sort actually orders; the table always sorts descending. */
const SortArrow = () => <ArrowDown className="h-4 w-4 shrink-0" strokeWidth={3} />;

const Lines = ({ items, more }: { items: string[]; more?: boolean }) =>
  items.length === 0 ? (
    <span className="text-[18px] text-slate">—</span>
  ) : (
    <ul className="space-y-0.5 text-[16px] leading-snug text-slate">
      {items.slice(0, 3).map((x) => (
        <li key={x}>{x}</li>
      ))}
      {more && items.length > 3 && <li key="more">+{items.length - 3}</li>}
    </ul>
  );

export default function Rankings() {
  const navigate = useNavigate();
  const [sort, setSort] = useState<SortKey>("both");
  const [mode, setMode] = useState<Mode>("avg");
  const [filters, setFilters] = useState<Record<FilterKey, string[]>>({
    neighborhood: [],
    cuisine: [],
    dietary: [],
    ownership: [],
    meal: [],
  });

  const { data, isLoading } = useCrwData();
  const [jamesBeardOnly, setJamesBeardOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateCarets = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateCarets();
    const el = stripRef.current;
    const ro = el ? new ResizeObserver(updateCarets) : null;
    ro?.observe(el!);
    window.addEventListener("resize", updateCarets);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateCarets);
    };
  }, [isLoading, updateCarets]);

  const scrollStrip = (dir: 1 | -1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.7), behavior: "smooth" });
  };
  const restaurants = data.restaurants;
  const ownershipOptions = data.ownershipOptions;

  const filterOptions = useMemo<Record<FilterKey, string[]>>(() => {
    const flat = restaurants.flatMap((r) => r.meals);
    const mealOpts: string[] = [];
    if (flat.some((m) => m.kind === "lunch")) mealOpts.push("Lunch");
    if (flat.some((m) => m.kind === "brunch")) mealOpts.push("Brunch");
    [...new Set(flat.filter((m) => m.kind === "dinner").map((m) => m.price))]
      .sort((a, b) => a - b)
      .forEach((p) => mealOpts.push(`$${fmtMoney(p)} Dinner`));
    return {
      neighborhood: [...new Set(restaurants.map((r) => r.neighborhood).filter(Boolean))].sort(),
      cuisine: [...new Set(restaurants.flatMap((r) => r.cuisine))].sort(),
      dietary: [...new Set(restaurants.flatMap((r) => r.dietary))].sort(),
      ownership: ownershipOptions.map((o) => o.label),
      meal: mealOpts,
    };
  }, [restaurants, ownershipOptions]);

  const rows = useMemo(() => {
    const ownershipMatches = (r: Restaurant, sel: string[]) => {
      if (sel.length === 0) return true;
      const selOptions = ownershipOptions.filter((o) => sel.includes(o.label));
      const labels = new Set(selOptions.filter((o) => o.kind === "label").map((o) => o.label));
      const groups = new Set(selOptions.filter((o) => o.kind === "group").map((o) => o.id.replace(/^group:/, "")));
      return r.ownership.some((x) => labels.has(x) || sel.includes(x)) || r.ownershipGroups.some((g) => groups.has(g));
    };
    const val = (v: number | null) => v ?? -Infinity;
    // One row per scored menu (a restaurant with lunch and dinner menus appears once per menu).
    const list = restaurants
      .flatMap((r) => r.meals.map((m) => ({ r, m })))
      .filter(({ r, m }) => {
        if (jamesBeardOnly && !r.jamesBeard) return false;
        const f = filters;
        if (f.neighborhood.length && !f.neighborhood.includes(r.neighborhood)) return false;
        if (f.cuisine.length && !f.cuisine.some((c) => r.cuisine.includes(c))) return false;
        // Dietary must match all selections; cuisine/neighborhood/meal match any.
        if (f.dietary.length && !f.dietary.every((d) => r.dietary.includes(d))) return false;
        if (f.ownership.length && !ownershipMatches(r, f.ownership)) return false;
        if (f.meal.length && !f.meal.includes(m.label)) return false;
        // Sorting by Originality leaves out menus with no originality rank (e.g.
        // average-meal-price / tasting-menu-only restaurants). They still appear
        // under Savings & Originality (overall) and under Savings.
        if (sort === "originality" && (mode === "avg" ? m.originalityAvgRank : m.originalityMaxRank) == null) return false;
        return true;
      })
      .map(({ r, m }) => ({ r, meal: m, savings: savingsOf(m, mode), originality: originalityOf(m, mode) }));
    return list.sort((a, b) => {
      if (sort === "savings") return val(b.savings) - val(a.savings) || b.meal.overallScore - a.meal.overallScore;
      if (sort === "originality") return val(b.originality) - val(a.originality) || b.meal.overallScore - a.meal.overallScore;
      return b.meal.overallScore - a.meal.overallScore || val(b.savings) - val(a.savings);
    });
  }, [restaurants, filters, mode, sort, jamesBeardOnly, ownershipOptions]);

  const maxSavings = Math.max(1, ...rows.map((x) => Math.max(0, x.savings ?? 0)));
  const anyFilter = Object.values(filters).some((v) => v.length > 0) || jamesBeardOnly;
  const selectedCount = Object.values(filters).reduce((n, v) => n + v.length, 0) + (jamesBeardOnly ? 1 : 0);

  const onFilterChange = (key: FilterKey, next: string[]) =>
    setFilters((f) => ({
      ...f,
      [key]: key === "ownership" ? expandOwnershipSelection(next, f.ownership, ownershipOptions) : next,
    }));

  const onSortChange = (v: SortKey) => {
    setSort(v);
    // The overall score is built on averages, so "both" only makes sense with Average.
    if (v === "both") setMode("avg");
  };

  const clearFilters = () => {
    setFilters({ neighborhood: [], cuisine: [], dietary: [], ownership: [], meal: [] });
    setJamesBeardOnly(false);
  };

  if (isLoading) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-16 pt-8 md:px-8">
        <h1 className="animate-rise text-[40px] font-black leading-[0.95] tracking-[-0.035em] text-ink sm:text-[56px] lg:text-[68px]">
          Chicago Restaurant Week Rankings
        </h1>
        <p className="py-24 text-center text-[18px] text-slate">Loading rankings…</p>
      </main>
    );
  }

  if (!data.hasMenuData) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-16 pt-8 md:px-8">
        <h1 className="animate-rise text-[40px] font-black leading-[0.95] tracking-[-0.035em] text-ink sm:text-[56px] lg:text-[68px]">
          Chicago Restaurant Week Rankings
        </h1>
        <div className="animate-rise mt-8 flex min-h-[340px] flex-col items-center justify-center rounded-[24px] border bg-white px-6 text-center shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] [animation-delay:60ms]">
          <p className="text-[36px] font-black leading-tight tracking-[-0.03em] text-ink md:text-[48px]">Rankings will begin soon</p>
          <p className="mt-4 max-w-[560px] text-[18px] leading-snug text-slate md:text-[20px]">
            Restaurant Week menus haven't been added yet. Once they're in, restaurants will be scored and ranked here.
          </p>
        </div>
      </main>
    );
  }

  const modeInfo = (
        <InfoTip
          label="What Average and Maximize mean"
          contentClassName="max-w-[340px]"
          short={
            <>
              <p className="text-[14px] leading-snug text-ink/90">
                <span className="font-bold text-ink">Average</span>: Rank by the restaurant's average savings or originality across all its menu options
              </p>
              <p className="mt-2 text-[14px] leading-snug text-ink/90">
                <span className="font-bold text-ink">Maximize</span>: Rank by the single best savings or originality value on the menu
              </p>
              <p className="mt-2 text-[14px] leading-snug text-ink/90">
                When sorting by Savings &amp; Originality, the overall score is built on averages so only average applies
              </p>
            </>
          }
          full={
            <>
              <p className="mt-4 text-[15px] font-bold leading-snug text-ink">What do &ldquo;Average&rdquo; and &ldquo;Maximize&rdquo; mean?</p>
              <p className="mt-2 text-[14px] leading-snug text-ink/90">
                Restaurant Week menus often offer several choices for each course. The menu items you select for each course will impact savings and originality.
              </p>
              <p className="mt-3 text-[14px] leading-snug text-ink/90">
                <span className="font-bold text-ink">Average</span> (default): Ranks restaurants by the average savings and/or originality of all the options on the Restaurant Week menu. You might choose this filter if you:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-snug text-ink/90">
                <li>want to try multiple dishes on the Restaurant Week menu with your group</li>
                <li>have dietary restrictions or preferences that may rule out some dishes</li>
                <li>want restaurants with consistently good options, not just one standout</li>
              </ul>
              <p className="mt-3 text-[14px] leading-snug text-ink/90">
                <span className="font-bold text-ink">Maximize:</span> Ranks restaurants by the best possible combination of courses, such as the options that save you the most. Choose this if you:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-snug text-ink/90">
                <li>will be ordering based on whatever offers the greatest savings or originality</li>
                <li>want to find standout dishes an average might hide</li>
                <li>want to get the most for your money</li>
                <li>are dining solo, or everyone plans to order the same thing</li>
              </ul>
              <p className="mt-3 text-[14px] leading-snug text-ink/90">
                Maximize is available when sorting by savings or originality, but not both. When both are selected, rankings use Average.
              </p>
              <p className="mt-3 text-[13px] leading-snug text-slate">Add-ons are not included. All values and comparisons are estimates.</p>
            </>
          }
        />
  );
  const sortControls = (
    <SidebarSortControls
      sort={sort}
      onSortChange={onSortChange}
      modeToggle={<ModeToggle mode={mode} onModeChange={setMode} sort={sort} fullWidth />}
      info={modeInfo}
    />
  );

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-16 pt-8 md:px-8">
      <h1 className="animate-rise text-[40px] font-black leading-[0.95] tracking-[-0.035em] text-ink sm:text-[56px] lg:text-[68px]">
        Chicago Restaurant Week Rankings
      </h1>

      <div className="lg:flex lg:items-start lg:gap-6">
        {/* Filters sidebar: inline on desktop so the page stays visible beside it */}
        {filtersOpen && (
          <aside className="animate-rise sticky top-6 hidden w-[288px] shrink-0 lg:block">
            <div className="rounded-[24px] border bg-white p-4 shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)]">
              <h2 className="px-1 pb-2 text-[18px] font-extrabold tracking-tight text-ink">Filters</h2>
              <FilterSidebarContent
          filterOptions={filterOptions}
          filters={filters}
          onFilterChange={onFilterChange}
          jamesBeardOnly={jamesBeardOnly}
          onToggleAwards={() => setJamesBeardOnly((v) => !v)}
          anyFilter={anyFilter}
          onClear={clearFilters}
          sortControls={sortControls}
              />
            </div>
          </aside>
        )}

        <div className="min-w-0 flex-1">
      <div className="animate-rise mt-7 flex items-center gap-2 [animation-delay:60ms]">
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          className="flex h-12 shrink-0 items-center gap-2 rounded-2xl border-2 border-ink/20 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/40 lg:border-transparent lg:bg-violet lg:text-white lg:shadow-[0_8px_20px_-10px_hsl(var(--violet))] lg:hover:brightness-110"
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2.75} />
          <span className="max-sm:hidden">{filtersOpen ? "Hide filters" : "Show filters"}</span>
          {selectedCount > 0 && <span className="tabular rounded-full bg-ink/10 px-1.5 text-[13px] lg:bg-white/20">{selectedCount}</span>}
        </button>

        <button
          type="button"
          aria-label="Scroll filters left"
          onClick={() => scrollStrip(-1)}
          disabled={!canScrollLeft}
          className="hidden h-12 w-10 shrink-0 items-center justify-center max-sm:hidden sm:flex rounded-2xl border-2 bg-white text-ink outline-none transition hover:border-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={3} />
        </button>

        <div
          ref={stripRef}
          onScroll={updateCarets}
          className="hidden min-w-0 flex-1 items-center gap-3 overflow-x-auto py-1 [scrollbar-width:none] sm:flex [&::-webkit-scrollbar]:hidden"
        >
        {!filtersOpen && (<>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-violet px-5 text-[16px] font-bold text-white shadow-[0_8px_20px_-10px_hsl(var(--violet))] outline-none transition hover:brightness-110">
            Sort by: {SORT_LABELS[sort]}
            <ChevronDown className="h-4 w-4" strokeWidth={3} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[240px] rounded-xl p-1.5">
            <DropdownMenuRadioGroup
              value={sort}
              onValueChange={(v) => {
                setSort(v as SortKey);
                // The overall score is built on averages, so "both" only makes sense with Average.
                if (v === "both") setMode("avg");
              }}
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <DropdownMenuRadioItem key={k} value={k} className="rounded-lg py-2 text-[15px]">
                  {SORT_LABELS[k]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <ModeToggle mode={mode} onModeChange={setMode} sort={sort} />
        {modeInfo}
        </>)}
        {!filtersOpen && (<>
        {FILTERS.map(({ key, label }) => (
          <FilterPill
            key={key}
            label={label}
            options={filterOptions[key]}
            selected={filters[key]}
            onChange={(next) => onFilterChange(key, next)}
          />
        ))}

        <button
          type="button"
          aria-pressed={jamesBeardOnly}
          onClick={() => setJamesBeardOnly((v) => !v)}
          className={cn(
            "flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 bg-white px-4 text-[16px] font-bold text-ink outline-none transition-colors hover:border-ink/30",
            jamesBeardOnly && "border-ink bg-ink text-white hover:border-ink",
          )}
        >
          {jamesBeardOnly ? "James Beard Nominee or Winner" : "Awards"}
        </button>
        </>)}


        </div>

        <button
          type="button"
          aria-label="Scroll filters right"
          onClick={() => scrollStrip(1)}
          disabled={!canScrollRight}
          className="hidden h-12 w-10 shrink-0 items-center justify-center max-sm:hidden sm:flex rounded-2xl border-2 bg-white text-ink outline-none transition hover:border-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={3} />
        </button>

        {anyFilter && (
          <button
            type="button"
            onClick={clearFilters}
            className="hidden h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-ink/20 bg-white px-4 text-[15px] font-bold text-ink outline-none transition-colors hover:border-ink/40 sm:flex"
          >
            <X className="h-4 w-4" strokeWidth={2.75} /> Clear filters
          </button>
        )}

        {/* Mobile bar: sort dropdown pinned right, without the "Sort by:" prefix */}
        <div className="ml-auto shrink-0 sm:hidden">
          <SortDropdown sort={sort} onChange={onSortChange} withPrefix={false} />
        </div>
      </div>


      <div className="animate-rise mt-8 overflow-hidden rounded-[24px] border bg-white shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] [animation-delay:120ms]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-[1120px]:min-w-[1080px]">
            <thead>
              <tr className="bg-muted text-[14px] font-bold leading-tight text-slate sm:text-[17px]">
                <th className="w-[76px] py-5 pl-3 pr-4 font-bold sm:w-[96px] sm:pr-5 min-[1120px]:w-[124px] min-[1120px]:pl-7 min-[1120px]:pr-6">
                  <span className={cn("inline-flex items-center gap-1", sort === "both" && mode === "avg" && "text-ink")}>
                    Score
                    {sort === "both" && mode === "avg" && <SortArrow />}
                  </span>
                </th>
                <th className="py-5 font-bold min-[1120px]:w-[270px]">Restaurant</th>
                <th className="hidden w-[170px] py-5 font-bold min-[1120px]:table-cell">Dietary options</th>
                <th className="hidden w-[190px] py-5 font-bold min-[1120px]:table-cell">Ownership</th>
                <th className="hidden w-[140px] py-5 font-bold min-[1120px]:table-cell">Meal</th>
                <th className="py-5 pr-3 font-bold sm:pr-6">
                  <span className={cn("inline-flex items-center gap-1", sort === "savings" && "text-ink")}>
                    {mode === "avg" ? "Average savings" : "Max savings"}
                    {sort === "savings" && <SortArrow />}
                  </span>
                </th>
                <th className="py-5 pr-3 font-bold sm:pr-8">
                  <span className={cn("inline-flex items-center gap-1", sort === "originality" && "text-ink")}>
                    {mode === "avg" ? "Average originality" : "Max originality"}
                    {sort === "originality" && <SortArrow />}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, meal, savings, originality }) => (
                <tr
                  key={`${r.id}-${meal.id}`}
                  tabIndex={0}
                  onClick={() => navigate(`/restaurant/${r.id}?meal=${meal.id}`)}
                  onKeyDown={(e) => e.key === "Enter" && navigate(`/restaurant/${r.id}?meal=${meal.id}`)}
                  className="group cursor-pointer border-t align-middle transition-colors hover:bg-cobalt-soft/40 focus-visible:bg-cobalt-soft/40 focus-visible:outline-none"
                >
                  <td className="py-5 pl-3 pr-4 sm:pr-5 min-[1120px]:pl-7 min-[1120px]:pr-6">
                    <ScoreRing score={Math.round(meal.overallScore)} stroke={7} className="w-12 sm:w-16 min-[1120px]:w-[78px]" />
                  </td>
                  <td className="py-5 pr-3 sm:pr-4">
                    <p className="text-[18px] font-extrabold sm:text-[22px] leading-tight tracking-tight text-ink group-hover:text-cobalt">
                      {r.name}
                      {mealNameOf(meal) && <span className="font-normal"> - {mealNameOf(meal)}</span>}
                    </p>
                    <p className="text-[14px] text-slate sm:text-[16px]">
                      {r.neighborhood} · {r.cuisine.join(", ")}
                    </p>
                  </td>
                  <td className="hidden py-5 pr-4 min-[1120px]:table-cell">
                    <Lines items={r.dietary} />
                  </td>
                  <td className="hidden py-5 pr-4 min-[1120px]:table-cell">
                    <Lines items={r.ownership} more />
                  </td>
                  <td className="hidden py-5 pr-4 text-[18px] font-bold text-ink min-[1120px]:table-cell">{meal.label}</td>
                  <td className="py-5 pr-3 sm:pr-4 min-[1120px]:pr-6">
                    <p
                      className={cn(
                        "tabular text-[20px] sm:text-[24px] font-extrabold leading-none",
                        savings != null && savings < 0 ? "text-ink" : "text-savings",
                      )}
                    >
                      {fmtSavings(savings, meal.includesEstimates)}
                    </p>
                    <Bar value={savings ?? 0} max={maxSavings} tone="savings" />
                  </td>
                  <td className="py-5 pr-3 sm:pr-4 min-[1120px]:pr-8">
                    <p className="tabular text-[20px] sm:text-[24px] font-extrabold leading-none text-violet">
                      {originality != null ? `${Math.round(originality)}%` : "—"}
                    </p>
                    <Bar value={originality ?? 0} max={100} tone="violet" />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[18px] text-slate">
                    No restaurants match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Spacer so the last rows can scroll clear of the sticky disclaimer */}
      <div className="h-28 sm:h-20" aria-hidden="true" />
        </div>
      </div>

      {/* Mobile filters panel (overlay) */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setFiltersOpen(false)}
            className="absolute inset-0 bg-black/60"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[320px] max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="text-[20px] font-extrabold tracking-tight text-ink">Filters</h2>
              <button
                type="button"
                aria-label="Hide filters"
                onClick={() => setFiltersOpen(false)}
                className="rounded-full p-1.5 text-ink hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <FilterSidebarContent
          filterOptions={filterOptions}
          filters={filters}
          onFilterChange={onFilterChange}
          jamesBeardOnly={jamesBeardOnly}
          onToggleAwards={() => setJamesBeardOnly((v) => !v)}
          anyFilter={anyFilter}
          onClear={clearFilters}
          sortControls={sortControls}
              />
            </div>
            <div className="border-t px-5 pb-16 pt-4">
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="flex h-12 w-full items-center justify-center rounded-2xl bg-cobalt text-[16px] font-bold text-white outline-none transition hover:brightness-110"
              >
                Hide filters
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Sticky disclaimer */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-muted/95 backdrop-blur">
        <p className="mx-auto max-w-[1400px] px-5 py-3 text-[12px] leading-snug text-slate md:px-8">{DISCLAIMER}</p>
      </div>
    </main>
  );
}
