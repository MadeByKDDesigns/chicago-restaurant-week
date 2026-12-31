import { ArrowLeft, Check, ChevronDown, Pencil } from "lucide-react";
import { Fragment, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { ScoreRing } from "@/components/ScoreRing";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/sonner";
import { Textarea } from "@/components/ui/textarea";
import { useFeedback, useSendFeedback } from "@/lib/api";
import { useCrwData } from "@/lib/crw";
import { dietaryTagLabel, fmtMoney, fmtPrice, fmtSavings, formatChecked, hasRankableMenu, type Meal, type MenuItem, type Source } from "@/lib/data";
import { isSharedWord, sharedWords } from "@/lib/menu";
import { cn } from "@/lib/utils";
import NotFound from "./NotFound";

/** Description text with words shared with the paired dish underlined in violet. */
function Highlighted({ text, shared, className }: { text: string; shared: Set<string>; className?: string }) {
  if (!text) return null;
  return (
    <p className={className}>
      {text.split(/(\s+)/).map((token, k) =>
        token.trim() && isSharedWord(shared, token) ? (
          <span key={k} className="font-medium text-violet underline decoration-2 underline-offset-2">
            {token}
          </span>
        ) : (
          <Fragment key={k}>{token}</Fragment>
        ),
      )}
    </p>
  );
}

function DietaryMarkers({ item }: { item: MenuItem }) {
  if (item.dietaryTags.length === 0) return null;
  return (
    <span className="mt-1 block text-[12px] font-semibold tracking-tight text-slate/80">
      {item.dietaryTags.map(dietaryTagLabel).join(" · ")}
    </span>
  );
}

function Item({
  item,
  pairDescription,
  showPrice,
}: {
  item: MenuItem;
  /** The other menu's paired-dish description; only words in BOTH descriptions are highlighted. */
  pairDescription: string | null;
  showPrice?: boolean;
}) {
  const shared = sharedWords(item.description, pairDescription ?? "");
  return (
    <div>
      <p className="text-[21px] font-extrabold leading-tight tracking-tight text-ink">
        {item.name}
        {showPrice && item.regularPrice != null && <span> — ${fmtPrice(item.regularPrice)}</span>}
      </p>
      {!showPrice && <DietaryMarkers item={item} />}
      <Highlighted text={item.description} shared={shared} className="mt-1 text-[17px] leading-snug text-slate" />
    </div>
  );
}

function RelationTag({ label }: { label: string }) {
  return (
    <div className="flex w-full items-center gap-2">
      <span className="h-0.5 min-w-3 flex-1 rounded-full bg-slate/25" />
      <span className="whitespace-nowrap rounded-full border border-slate/30 bg-white px-2.5 py-1 text-[12px] font-bold tracking-tight text-slate">
        {label}
      </span>
      <span className="h-0.5 min-w-3 flex-1 rounded-full bg-slate/25" />
    </div>
  );
}

function ComparisonNote({ meal, className }: { meal: Meal; className?: string }) {
  const checked = formatChecked(meal.comparisonCheckedOn || null);
  const sourceLabelText = meal.comparisonSourceName || (meal.comparisonSourceUrl ? sourceLabel(meal.comparisonSourceUrl) : "");
  if (!meal.comparisonNote && !sourceLabelText) return null;
  return (
    <div className={cn("rounded-[20px] border-2 border-dashed border-slate/30 bg-white/70 px-6 py-5", className)}>
      {meal.comparisonNote && (
        <p className="text-[16px] leading-relaxed text-ink/90">{meal.comparisonNote}</p>
      )}
      {sourceLabelText && (
        <p className="mt-3 text-[14px] leading-snug text-slate">
          <span className="font-bold text-ink">Source:</span>{" "}
          {meal.comparisonSourceUrl ? (
            <a href={sourceHref(meal.comparisonSourceUrl)} target="_blank" rel="noreferrer" className="font-semibold text-cobalt underline underline-offset-2">
              {sourceLabelText}
            </a>
          ) : (
            <span className="font-semibold text-ink">{sourceLabelText}</span>
          )}
          {checked && <span> on {checked}</span>}
        </p>
      )}
    </div>
  );
}

/** "Drink – typical price ~$12 (estimate)" for price_basis = 'typical_drink_price' dishes. */
function DrinkEstimate({ price, className }: { price: number; className?: string }) {
  return (
    <span className={className}>
      Drink – typical price <span className="tabular italic">~${fmtMoney(price)}</span> (estimate)
    </span>
  );
}

function NoMatch({
  category,
  avgPrice,
  drinkPrice,
}: {
  category: string | null;
  avgPrice: number | null;
  drinkPrice: number | null;
}) {
  return (
    <div className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-input px-4 py-4 text-center">
      {drinkPrice != null ? (
        <DrinkEstimate price={drinkPrice} className="text-[16px] text-slate" />
      ) : (
        <>
          <span className="text-[16px] text-slate">No close match on the regular menu.</span>
          {category && avgPrice != null && (
            <span className="text-[15px] text-slate">
              Avg {category} price: <span className="tabular font-bold text-ink">${fmtPrice(avgPrice)}</span>
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** Phone layout: one card per compared pair, RW dish left, regular dish right; tap to see descriptions. */
function CompareCard({ item }: { item: MenuItem }) {
  const [open, setOpen] = useState(false);
  const shared = sharedWords(item.description, item.regularDescription ?? "");
  const hasRegular = item.regularName != null;
  const drinkPrice = item.isTypicalDrinkPrice ? item.regularPrice : null;
  const avg =
    drinkPrice == null && item.categoryName && item.categoryAvgPrice != null ? (
      <span className="mt-1 block text-[13px] not-italic text-slate">
        Avg {item.categoryName} price: <span className="tabular font-bold text-ink">${fmtPrice(item.categoryAvgPrice)}</span>
      </span>
    ) : null;
  return (
    <div className="relative mt-3 first:mt-2">
      <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-slate/30 bg-white px-2 py-0.5 text-[11px] font-bold tracking-tight text-slate">
        {item.relationLabel}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "block w-full rounded-2xl border bg-white text-left transition-shadow active:scale-[0.99]",
          open && "shadow-[0_4px_20px_-10px_rgba(10,16,48,0.3)]",
        )}
      >
        <div className="grid grid-cols-[1fr_1px_1fr]">
          <div className="px-3.5 pb-3 pt-4">
            <p className="text-[16px] font-extrabold leading-tight tracking-tight text-ink">{item.name}</p>
            <DietaryMarkers item={item} />
          </div>
          <div className="bg-border" />
          <div className="px-3.5 pb-3 pt-4">
            {hasRegular ? (
              <p className="text-[16px] font-extrabold leading-tight tracking-tight text-ink">{item.regularName}</p>
            ) : drinkPrice != null ? (
              <DrinkEstimate price={drinkPrice} className="block text-[14px] font-medium leading-snug text-slate" />
            ) : (
              <span className="block text-[14px] font-medium italic leading-snug text-slate/80">No close match on the regular menu</span>
            )}
          </div>
        </div>
        <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="overflow-hidden">
            <div className="grid grid-cols-[1fr_1px_1fr]">
              <div className="px-3.5 pb-3">
                <Highlighted text={item.description} shared={shared} className="text-[14px] leading-snug text-slate" />
              </div>
              <div className="bg-border" />
              <div className="px-3.5 pb-3">
                {hasRegular ? (
                  <>
                    <Highlighted text={item.regularDescription ?? ""} shared={shared} className="text-[14px] leading-snug text-slate" />
                    {item.regularPrice != null && (
                      <p className="tabular mt-1.5 text-[14px] font-bold text-ink">${fmtPrice(item.regularPrice)}</p>
                    )}
                  </>
                ) : (
                  avg
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-center border-t border-dashed pb-1 pt-0.5">
          <ChevronDown className={cn("h-4 w-4 text-slate transition-transform duration-300", open && "rotate-180")} strokeWidth={2.5} />
        </div>
      </button>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2 px-2 text-center first:pl-0 last:pr-0 sm:gap-3 sm:px-4 md:px-8">
      <span className="whitespace-nowrap text-[13px] font-bold text-ink sm:text-[17px]">{label}</span>
      <div className="flex h-[72px] items-center sm:h-[112px]">{children}</div>
    </div>
  );
}

function sourceHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function sourceLabel(url: string) {
  return url.replace(/^https?:\/\//i, "");
}

function FeedbackTray({ menuKey, restaurantName, sources }: { menuKey: string; restaurantName: string; sources: Source[] }) {
  const { data } = useFeedback(menuKey);
  const send = useSendFeedback(menuKey);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const marked = data?.markedAccurate ?? false;

  const markAccurate = () => {
    if (marked) return;
    send.mutate(
      { kind: "accurate" },
      {
        onSuccess: () => toast.success("Thanks for confirming this menu."),
        onError: () => toast.error("Couldn't save that. Please try again."),
      },
    );
  };

  const submitEdit = () => {
    if (message.trim().length < 3) return;
    send.mutate(
      { kind: "edit", message: message.trim() },
      {
        onSuccess: () => {
          toast.success("Thanks — your suggestion was sent for review.");
          setMessage("");
          setOpen(false);
        },
        onError: () => toast.error("Couldn't send your suggestion. Please try again."),
      },
    );
  };

  const btn =
    "flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-slate/30 bg-white/70 px-3 text-[14px] font-semibold sm:h-12 sm:flex-none sm:gap-2 sm:rounded-2xl sm:px-5 sm:text-[16px] text-slate transition-colors hover:border-slate/50 hover:text-ink disabled:cursor-default";

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-muted/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:gap-4 sm:px-5 sm:py-4 md:px-8">
        {sources.length > 0 && (
          <div className="flex min-w-0 gap-2 text-[12px] leading-snug text-slate sm:gap-4 sm:text-[15px] md:text-[16px]">
            <span className="font-bold">Sources:</span>
            <div className="flex min-w-0 flex-col">
              {sources.map((s) => (
                <span key={s.url} className="truncate">
                  <a href={sourceHref(s.url)} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
                    {sourceLabel(s.url)}
                  </a>
                  {s.checked && <span className="whitespace-nowrap"> on {s.checked}</span>}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto sm:gap-3">
          <button type="button" onClick={markAccurate} disabled={marked || send.isPending} className={cn(btn, marked && "bg-slate/10 text-ink")}>
            <Check className="h-4 w-4" strokeWidth={3} />
            {marked ? "Marked accurate" : "Looks accurate"}
            {data && data.accurate > 0 && <span className="tabular text-[14px] font-medium opacity-70">· {data.accurate}</span>}
          </button>
          <button type="button" onClick={() => setOpen(true)} className={btn}>
            <Pencil className="h-4 w-4" />
            Suggest an edit
          </button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-extrabold tracking-tight">Suggest an edit</DialogTitle>
            <DialogDescription>Spot a wrong dish, price, or ingredient at {restaurantName}? Tell us what to fix.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
            rows={5}
            placeholder="e.g. The Arancini now comes with pesto instead of marinara."
            className="rounded-xl text-[16px]"
            autoFocus
          />
          <DialogFooter>
            <button
              type="button"
              onClick={submitEdit}
              disabled={message.trim().length < 3 || send.isPending}
              className="h-12 rounded-2xl bg-cobalt px-6 text-[16px] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {send.isPending ? "Sending…" : "Send suggestion"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function RestaurantPage() {
  const { id } = useParams();
  const { data, isLoading } = useCrwData();
  const [params, setParams] = useSearchParams();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-44 pt-8 md:px-8">
        <p className="py-24 text-center text-[18px] text-slate">Loading menu…</p>
      </main>
    );
  }

  const restaurant = data.restaurants.find((r) => r.id === id);
  const meal = restaurant ? (restaurant.meals.find((m) => m.id === params.get("meal")) ?? restaurant.meals[0]!) : null;

  if (!restaurant || !meal || !hasRankableMenu(restaurant)) return <NotFound />;

  const cardHead = "bg-muted px-7 py-5 text-[26px] font-extrabold tracking-tight text-ink md:text-[30px]";
  const regularHead = meal.regularRange ? `Regular Menu ${meal.regularRange}` : "Regular Menu";
  const savingsNegative = meal.savingsAvg != null && meal.savingsAvg < 0;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-44 pt-8 md:px-8">
      {/* Header — plain page header, not a card */}
      <div className="animate-rise flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link to="/rankings" className="inline-flex items-center gap-2 text-[17px] font-semibold text-cobalt hover:underline">
            <ArrowLeft className="h-5 w-5" /> Back to Rankings
          </Link>
          <h1 className="mt-2 text-[48px] font-black leading-[0.95] tracking-[-0.04em] text-ink sm:text-[72px]">{restaurant.name}</h1>
          <p className="mt-2 text-[22px] text-slate sm:text-[26px]">
            {restaurant.neighborhood} · {restaurant.cuisine.join(", ")}
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger className="mt-6 flex h-14 w-full max-w-[420px] items-center justify-between rounded-2xl border-2 bg-white px-6 text-[20px] font-bold text-ink outline-none transition-colors hover:border-ink/30 data-[state=open]:border-ink/40">
              {meal.label}
              <ChevronDown className="h-5 w-5" strokeWidth={3} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] rounded-xl p-1.5">
              <DropdownMenuRadioGroup value={meal.id} onValueChange={(v) => setParams({ meal: v }, { replace: true })}>
                {restaurant.meals.map((m) => (
                  <DropdownMenuRadioItem key={m.id} value={m.id} className="rounded-lg py-2.5 text-[16px] font-semibold">
                    {m.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex w-full divide-x lg:w-auto lg:pt-10">
          <Stat label="Overall">
            <ScoreRing score={Math.round(meal.overallScore)} variant="progress" className="w-[68px] sm:w-[104px]" stroke={7} />
          </Stat>
          <Stat label="Avg savings">
            <span
              className={cn(
                "tabular text-[32px] font-black tracking-tight sm:text-[48px] md:text-[64px]",
                savingsNegative ? "text-ink" : "text-savings",
              )}
            >
              {fmtSavings(meal.savingsAvg, meal.includesEstimates)}
            </span>
          </Stat>
          {!meal.isAverageMealPrice && (
            <Stat label="Uniqueness">
              <span className="tabular text-[32px] font-black tracking-tight text-violet sm:text-[48px] md:text-[64px]">
                {meal.avgOriginality != null ? `${Math.round(meal.avgOriginality)}%` : "—"}
              </span>
            </Stat>
          )}
        </div>
      </div>

      {meal.isAverageMealPrice ? (
        <>
          {/* Desktop: RW menu beside the one comparison note (no regular-menu column, no per-dish chips) */}
          <div className="animate-rise mt-10 hidden items-start gap-8 md:grid md:grid-cols-[1fr_minmax(320px,420px)] [animation-delay:80ms]">
            <div>
              <h2 className={cn(cardHead, "rounded-t-[24px] border border-b-0")}>Restaurant Week Menu ${fmtMoney(meal.price)}</h2>
              <div className="rounded-b-[24px] border bg-white px-7 pb-6">
                {meal.courses.map((course, ci) => (
                  <div key={course.name}>
                    <h3 className={cn("pt-6 text-[19px] font-bold text-slate", ci > 0 && "mt-2 border-t pt-6")}>{course.name}</h3>
                    {course.items.map((item) => (
                      <div key={item.name} className="py-4">
                        <Item item={item} pairDescription={null} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <ComparisonNote meal={meal} className="md:sticky md:top-6" />
          </div>

          {/* Mobile: RW menu full width, then the comparison note */}
          <section className="animate-rise mt-8 overflow-hidden rounded-[24px] border bg-muted/40 md:hidden [animation-delay:80ms]">
            <h2 className="bg-muted px-5 py-4 text-[16px] font-extrabold leading-tight tracking-tight text-ink">
              Restaurant Week
              <span className="tabular block text-[20px]">${fmtMoney(meal.price)}</span>
            </h2>
            <div className="space-y-2 px-5 pb-2 pt-4">
              {meal.courses.map((course) => (
                <div key={course.name}>
                  <h3 className="text-[15px] font-bold uppercase tracking-wide text-slate">{course.name}</h3>
                  {course.items.map((item) => (
                    <div key={item.name} className="py-3">
                      <Item item={item} pairDescription={null} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="px-3 pb-4">
              <ComparisonNote meal={meal} />
            </div>
          </section>
        </>
      ) : (
        <>
      {/* Desktop: paired rows across both menus */}
      <div className="animate-rise mt-10 hidden grid-cols-[1fr_170px_1fr] md:grid [animation-delay:80ms]">
        <h2 className={cn(cardHead, "rounded-t-[24px] border border-b-0")}>Restaurant Week Menu ${fmtMoney(meal.price)}</h2>
        <div />
        <h2 className={cn(cardHead, "rounded-t-[24px] border border-b-0")}>{regularHead}</h2>

        {meal.courses.map((course, ci) => (
          <Fragment key={course.name}>
            <div className={cn("border-x bg-white px-7 pt-6", ci > 0 && "pt-8")}>
              <h3 className={cn("text-[19px] font-bold text-slate", ci > 0 && "border-t pt-6")}>{course.name}</h3>
            </div>
            <div />
            <div className={cn("border-x bg-white px-7 pt-6", ci > 0 && "pt-8")}>
              <h3 className={cn("text-[19px] font-bold text-slate", ci > 0 && "border-t pt-6")}>{course.name}</h3>
            </div>
            {course.items.map((item) => (
              <Fragment key={item.name}>
                <div className="border-x bg-white px-7 py-4">
                  <Item item={item} pairDescription={item.regularName ? item.regularDescription : null} />
                </div>
                <div className="flex items-center">
                  <RelationTag label={item.relationLabel} />
                </div>
                <div className="border-x bg-white px-7 py-4">
                  {item.regularName ? (
                    <Item
                      item={{
                        ...item,
                        name: item.regularName,
                        description: item.regularDescription ?? "",
                        dietaryTags: [],
                      }}
                      pairDescription={item.description}
                      showPrice
                    />
                  ) : (
                    <NoMatch
                      category={item.categoryName}
                      avgPrice={item.categoryAvgPrice}
                      drinkPrice={item.isTypicalDrinkPrice ? item.regularPrice : null}
                    />
                  )}
                </div>
              </Fragment>
            ))}
          </Fragment>
        ))}
        <div className="h-6 rounded-b-[24px] border border-t-0 bg-white" />
        <div />
        <div className="h-6 rounded-b-[24px] border border-t-0 bg-white" />
      </div>

      {/* Mobile: side-by-side comparison cards */}
      <section className="animate-rise mt-8 overflow-hidden rounded-[24px] border bg-muted/40 md:hidden [animation-delay:80ms]">
        <div className="grid grid-cols-[1fr_1px_1fr] bg-muted">
          <h2 className="px-4 py-4 text-[16px] font-extrabold leading-tight tracking-tight text-ink">
            Restaurant Week
            <span className="tabular block text-[20px]">${fmtMoney(meal.price)}</span>
          </h2>
          <div className="bg-border" />
          <h2 className="px-4 py-4 text-[16px] font-extrabold leading-tight tracking-tight text-ink">
            Regular Menu
            {meal.regularRange && <span className="tabular block text-[20px]">{meal.regularRange}</span>}
          </h2>
        </div>
        <div className="space-y-5 px-3 pb-4 pt-4">
          {meal.courses.map((course) => (
            <div key={course.name}>
              <h3 className="px-1 text-[15px] font-bold uppercase tracking-wide text-slate">{course.name}</h3>
              <div className="mt-2">
                {course.items.map((item) => (
                  <CompareCard key={item.name} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

        </>
      )}

      {meal.addOns.length > 0 && (
        <p className="animate-rise mt-6 text-[16px] text-slate [animation-delay:120ms]">
          <span className="font-bold text-ink">Add-ons:</span>{" "}
          {meal.addOns.map((a) => `${a.name} +$${fmtMoney(a.price)}`).join(" · ")}
        </p>
      )}

      <FeedbackTray menuKey={meal.id} restaurantName={restaurant.name} sources={meal.sources} />
    </main>
  );
}
