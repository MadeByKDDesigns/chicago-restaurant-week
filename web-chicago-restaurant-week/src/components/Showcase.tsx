import { ArrowRight, Award as AwardIcon, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ScoreRing } from "@/components/ScoreRing";
import { useCrwData } from "@/lib/crw";
import { fmtSavings, getAwards, hasRankableMenu } from "@/lib/data";

const bestMeal = (r: { meals: { savingsAvg: number | null; avgOriginality: number | null; includesEstimates: boolean }[] }) =>
  [...r.meals].sort((a, b) => (b.avgOriginality ?? -1) - (a.avgOriginality ?? -1))[0];

/** Left card in showcase mode: the full ranked list, replacing the progress count and voting. */
export function RankingsPanel() {
  const [query, setQuery] = useState("");
  const { data } = useCrwData();
  const ranked = useMemo(
    () => [...data.restaurants].filter(hasRankableMenu).sort((a, b) => b.score - a.score),
    [data.restaurants],
  );
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ranked
      .map((r, i) => ({ r, rank: i + 1 }))
      .filter(({ r }) => !q || `${r.name} ${r.neighborhood} ${r.cuisine.join(", ")}`.toLowerCase().includes(q));
  }, [ranked, query]);

  return (
    <section className="animate-rise flex flex-col overflow-hidden rounded-[24px] border bg-white shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-7 pb-6 pt-8 md:px-10">
        <h2 className="text-[40px] font-extrabold leading-none tracking-[-0.03em] text-ink md:text-[48px]">Rankings</h2>
        {data.hasMenuData && (
          <p className="tabular text-[16px] font-semibold text-slate md:text-[17px]">
            {data.rankedCount} of {data.totalCount} restaurants ranked
          </p>
        )}
      </div>

      {!data.hasMenuData ? (
        <p className="border-t px-7 py-10 text-[19px] leading-snug text-slate md:px-10">
          Rankings will appear here as soon as Restaurant Week menus are added.
        </p>
      ) : (
        <>
          <div className="hidden grid-cols-[44px_1fr_96px_96px] gap-4 border-y bg-muted/50 px-7 py-2.5 text-[13px] font-bold uppercase tracking-wide text-slate sm:grid md:px-10">
            <span>#</span>
            <span>Restaurant</span>
            <span className="text-right">Savings</span>
            <span className="text-right">Original</span>
          </div>
          <ul className="scroll-thin max-h-[560px] overflow-y-auto border-t sm:border-t-0">
            {rows.map(({ r, rank }) => (
              <li key={r.id} className="border-b last:border-b-0">
                <Link
                  to={`/restaurant/${r.id}`}
                  className="group grid grid-cols-[44px_1fr_auto] items-center gap-4 px-7 py-3.5 transition-colors hover:bg-muted/60 sm:grid-cols-[44px_1fr_96px_96px] md:px-10"
                >
                  <ScoreRing score={Math.round(r.score)} stroke={8} className="w-11" textClassName="text-[15px]" />
                  <div className="min-w-0">
                    <p className="truncate text-[19px] font-bold leading-tight tracking-tight text-ink group-hover:text-cobalt md:text-[21px]">
                      <span className="mr-2 text-slate/70 tabular">{rank}</span>
                      {r.name}
                    </p>
                    <p className="truncate text-[15px] text-slate md:text-[16px]">
                      {r.neighborhood} · {r.cuisine.join(", ")}
                    </p>
                  </div>
                  <span className="tabular hidden text-right text-[19px] font-bold text-savings sm:block">
                    {fmtSavings(bestMeal(r)?.savingsAvg ?? null, bestMeal(r)?.includesEstimates ?? false)}
                  </span>
                  <span className="tabular text-right text-[19px] font-bold text-violet">
                    {bestMeal(r)?.avgOriginality != null ? `${Math.round(bestMeal(r)!.avgOriginality!)}%` : "—"}
                  </span>
                </Link>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="px-10 py-10 text-center text-[17px] text-slate">No restaurants match “{query}”.</li>
            )}
          </ul>
          <div className="flex flex-col gap-3 border-t px-7 py-6 sm:flex-row md:px-10">
            <label className="flex h-[54px] shrink-0 items-center sm:flex-1 gap-3 rounded-full border-2 border-input bg-white px-5 transition-colors focus-within:border-cobalt">
              <Search className="h-5 w-5 text-slate" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search restaurants"
                className="h-full flex-1 bg-transparent text-[18px] text-ink outline-none placeholder:text-slate"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="rounded-full p-1 text-slate hover:bg-muted">
                  <X className="h-5 w-5" />
                </button>
              )}
            </label>
            <Link
              to="/rankings"
              className="flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-cobalt px-6 text-[18px] font-semibold text-white shadow-[0_6px_16px_-8px_hsl(var(--cobalt))] transition hover:brightness-110"
            >
              Full rankings <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

/** Right column in showcase mode: compact category-winner cards. */
export function Standouts() {
  const { data } = useCrwData();
  const awards = getAwards(data.restaurants);
  if (awards.length === 0) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {awards.map((a, i) => (
        <Link
          key={a.id}
          to={`/restaurant/${a.restaurant.id}?meal=${a.mealId}`}
          style={{ animationDelay: `${80 + i * 50}ms` }}
          className="animate-rise group flex flex-col rounded-[20px] border bg-white p-5 shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] transition-transform hover:-translate-y-0.5"
        >
          <span className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wide text-violet">
            <AwardIcon className="h-4 w-4" strokeWidth={2.5} />
            {a.title}
          </span>
          <span className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight text-ink group-hover:text-cobalt">
            {a.restaurant.name}
          </span>
          <span className="mt-1 text-[15px] leading-snug text-slate">{a.detail}</span>
        </Link>
      ))}
    </div>
  );
}
