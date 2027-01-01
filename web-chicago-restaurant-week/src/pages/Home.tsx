import { ArrowUp, Check, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { RankingsPanel, Standouts } from "@/components/Showcase";
import { ScoreRing } from "@/components/ScoreRing";
import { Skyline } from "@/components/Skyline";
import { toast } from "@/components/ui/sonner";
import { useToggleVote, useVotes } from "@/lib/api";
import { useCrwData } from "@/lib/crw";
import { EVENT, hasRankableMenu } from "@/lib/data";
import { useSiteMode } from "@/lib/site";
import { cn } from "@/lib/utils";

function daysUntil(dateIso: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  const target = Date.UTC(y!, m! - 1, d!);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

function Countdown() {
  const toStart = daysUntil(EVENT.start);
  const toEnd = daysUntil(EVENT.end);
  let headline: string;
  if (toStart > 1) headline = `In ${toStart} days`;
  else if (toStart === 1) headline = "Tomorrow";
  else if (toEnd >= 0) headline = `Day ${1 - toStart}`;
  else headline = "See you next year";

  return (
    <section className="animate-rise relative overflow-hidden rounded-[24px] border bg-white shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] [animation-delay:160ms]">
      <div className="relative z-10 px-7 pt-7 md:px-8 md:pt-8">
        <h2 className="text-[26px] font-bold tracking-tight text-ink md:text-[30px]">{EVENT.name}</h2>
        <p className="mt-1 text-[44px] font-black uppercase leading-[0.95] tracking-[-0.03em] text-cobalt md:text-[56px] lg:text-[44px] xl:text-[58px]">
          {headline}
        </p>
        <p className="mt-3 text-[20px] font-semibold tracking-tight text-ink md:text-[24px]">{EVENT.label}</p>
      </div>
      <Skyline className="-mt-10 block h-[190px] w-full md:-mt-16 md:h-[230px]" />
    </section>
  );
}

function TopRankings() {
  const { data } = useCrwData();
  const top = [...data.restaurants].filter(hasRankableMenu)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return (
    <section className="animate-rise rounded-[24px] border bg-white p-7 shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] [animation-delay:80ms] md:p-8">
      <h2 className="text-[40px] font-extrabold leading-none tracking-[-0.03em] text-violet md:text-[46px]">Rankings</h2>
      {(!data.hasMenuData || top.length === 0) ? (
        <p className="mt-8 text-[19px] leading-snug text-slate md:text-[21px]">
          Rankings will appear here as soon as Restaurant Week menus are added.
        </p>
      ) : (
        <>
          <div className="mt-7 grid grid-cols-3 gap-3">
            {top.map((r) => (
              <Link key={r.id} to={`/restaurant/${r.id}?meal=${r.meals[0]!.id}`} className="group flex flex-col items-center gap-3 text-center">
                <ScoreRing
                  score={Math.round(r.score)}
                  stroke={6}
                  tone="violet"
                  variant="progress"
                  className="w-full max-w-[136px] transition-transform duration-300 group-hover:-translate-y-1"
                />
                <span className="text-[17px] font-medium leading-tight text-ink group-hover:text-violet">{r.name}</span>
              </Link>
            ))}
          </div>
          <Link
            to="/rankings"
            className="mt-7 flex h-[60px] items-center justify-center rounded-2xl border-2 border-violet text-[22px] font-bold text-violet transition-colors hover:bg-violet hover:text-white"
          >
            View all
          </Link>
        </>
      )}
    </section>
  );
}

function VoteList() {
  const [query, setQuery] = useState("");
  const { data: votes } = useVotes();
  const { data: crw } = useCrwData();
  const toggle = useToggleVote();

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return crw.candidates.map((c) => ({
      ...c,
      total: votes?.counts[c.slug] ?? 0,
      voted: votes?.voted.includes(c.slug) ?? false,
    }))
      .filter((c) => !q || `${c.name} ${c.neighborhood} ${c.cuisine}`.toLowerCase().includes(q))
      .sort((a, b) => b.total - a.total);
  }, [crw.candidates, votes, query]);

  const onVote = (slug: string, name: string, voted: boolean) => {
    toggle.mutate(
      { slug, on: !voted },
      { onError: () => toast.error("Couldn't save your vote. Please try again.") },
    );
    if (!voted) toast.success(`Voted for ${name}`);
  };

  return (
    <div className="flex min-h-0 flex-col">
      <h2 className="px-7 pt-8 text-[34px] font-extrabold leading-[1.05] tracking-tight text-ink md:px-10 md:text-[42px]">
        Vote for which restaurants will be added next:
      </h2>
      <ul className="scroll-thin mt-4 max-h-[372px] overflow-y-auto lg:h-[480px] lg:max-h-none">
        {rows.map((c) => (
          <li
            key={c.slug}
            className={cn(
              "flex items-center gap-4 border-b px-7 py-3.5 transition-colors last:border-b-0 md:px-10",
              c.voted ? "bg-cobalt-soft/60" : "hover:bg-muted/60",
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[21px] font-bold leading-tight tracking-tight text-ink">{c.name}</p>
              <p className="truncate text-[16px] text-slate">
                {c.neighborhood} · {c.cuisine}
              </p>
            </div>
            <span className="tabular flex w-16 items-center justify-end gap-1.5 text-[21px] font-semibold text-ink">
              {c.total}
              <svg viewBox="0 0 10 8" className="h-2.5 w-2.5 fill-slate" aria-hidden>
                <path d="M5 0l5 8H0z" />
              </svg>
            </span>
            <button
              type="button"
              onClick={() => onVote(c.slug, c.name, c.voted)}
              aria-pressed={c.voted}
              className={cn(
                "flex h-[52px] w-[134px] shrink-0 items-center justify-center gap-2 rounded-2xl text-[20px] font-semibold transition-all active:scale-95",
                c.voted
                  ? "bg-cobalt-soft text-cobalt hover:bg-cobalt/15"
                  : "bg-cobalt text-white shadow-[0_6px_16px_-8px_hsl(var(--cobalt))] hover:brightness-110",
              )}
            >
              {c.voted ? <Check className="h-5 w-5" strokeWidth={3} /> : <ArrowUp className="h-5 w-5" strokeWidth={2.75} />}
              {c.voted ? "Voted" : "Vote"}
            </button>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="px-10 py-10 text-center text-[17px] text-slate">
            {crw.candidates.length === 0 ? "No restaurants to vote on yet." : <>No restaurants match “{query}”.</>}
          </li>
        )}
      </ul>
      <div className="border-t px-7 py-6 md:px-10">
        <label className="flex h-[58px] items-center gap-3 rounded-full border-2 border-input bg-white px-5 transition-colors focus-within:border-cobalt">
          <Search className="h-6 w-6 text-slate" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants"
            className="h-full flex-1 bg-transparent text-[19px] text-ink outline-none placeholder:text-slate"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="rounded-full p-1 text-slate hover:bg-muted">
              <X className="h-5 w-5" />
            </button>
          )}
        </label>
      </div>
    </div>
  );
}

export default function Home() {
  const mode = useSiteMode();
  const { data, isLoading } = useCrwData();
  const rankedCount = data.rankedCount;
  const menuCount = data.restaurants.reduce((n, r) => n + r.meals.length, 0);
  const totalCount = data.totalCount > 0 ? data.totalCount : EVENT.totalCount;
  const pct = totalCount > 0 ? (rankedCount / totalCount) * 100 : 0;
  // Once Restaurant Week starts, Rankings takes the countdown's spot (top) and vice versa.
  const started = daysUntil(EVENT.start) <= 0;

  if (isLoading) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 py-8 md:px-8">
        <p className="py-24 text-center text-[18px] text-slate">Loading Chicago Restaurant Week…</p>
      </main>
    );
  }

  if (mode === "showcase") {
    return (
      <main className="mx-auto grid max-w-[1400px] gap-6 px-5 py-8 md:px-8 lg:grid-cols-[1.12fr_1fr] lg:items-start lg:gap-7">
        <RankingsPanel />
        <div className="flex flex-col gap-6 lg:gap-7">
          <Standouts />
          <Countdown />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-[1400px] gap-6 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-7">
      {/* Left column on desktop (third width): Countdown above Rankings until the event
          starts, then they swap. On mobile they sit first and last around voting. */}
      <div className={started ? "order-3 lg:col-start-1 lg:row-start-2" : "order-1 lg:col-start-1 lg:row-start-1"}>
        <Countdown />
      </div>

      {/* Ranked count + voting: right side on desktop (spans both rows), middle on mobile. */}
      <section className="animate-rise order-2 flex flex-col overflow-hidden rounded-[24px] border bg-white shadow-[0_2px_24px_-12px_rgba(10,16,48,0.18)] lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="px-7 pb-8 pt-8 md:px-10">
          {data.hasMenuData ? (
            <>
              <p className="tabular text-[52px] font-black leading-[0.9] tracking-[-0.04em] text-ink sm:text-[68px] md:text-[80px]">
                {rankedCount}
              </p>
              <p className="mt-3 text-[20px] font-semibold tracking-tight text-ink md:text-[22px]">restaurants have been ranked!</p>
              <p className="mt-1.5 text-[16px] md:text-[18px]">
                <span className="tabular font-bold text-ink">{menuCount}</span>{" "}
                <span className="text-slate">menus added</span>
              </p>
              <div className="mt-5 h-[26px] w-full overflow-hidden rounded-full bg-track">
                <div className="animate-grow h-full rounded-full bg-cobalt" style={{ width: `${pct}%` }} />
              </div>
            </>
          ) : (
            <>
              <h2 className="text-[40px] font-black leading-[0.95] tracking-[-0.035em] text-ink sm:text-[56px] md:text-[64px]">
                Rankings will begin soon
              </h2>
              <p className="mt-3 text-[20px] font-semibold tracking-tight text-slate md:text-[22px]">
                Restaurant Week menus haven't been added yet.
              </p>
            </>
          )}
        </div>
        <div className="border-t" />
        <VoteList />
      </section>

      <div className={started ? "order-1 lg:col-start-1 lg:row-start-1" : "order-3 lg:col-start-1 lg:row-start-2"}>
        <TopRankings />
      </div>
    </main>
  );
}
