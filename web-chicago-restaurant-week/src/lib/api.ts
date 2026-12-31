import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ensureAnonSession, supabase } from "./crw";

/**
 * Votes and menu feedback, stored in Supabase ("Tracker") with the publishable
 * key plus an anonymous per-device session. One vote per device per restaurant
 * (crw_restaurant_votes), one "Looks accurate" per device per menu
 * (crw_menu_accuracy), and write-only edit suggestions (crw_menu_suggestions).
 * Public totals come from the crw_vote_counts / crw_accuracy_counts views.
 */

type VotesResponse = { counts: Record<string, number>; voted: string[] };
type FeedbackResponse = { accurate: number; markedAccurate?: boolean };

/** Postgres unique-violation: this device already voted/confirmed — treat as done, not an error. */
const isUniqueViolation = (error: { code?: string } | null) => error?.code === "23505";

async function fetchVotes(): Promise<VotesResponse> {
  if (!supabase) return { counts: {}, voted: [] };
  await ensureAnonSession();
  const [totals, mine] = await Promise.all([
    supabase.from("crw_vote_counts").select("restaurant_id, votes"),
    supabase.from("crw_restaurant_votes").select("restaurant_id"),
  ]);
  if (totals.error) throw totals.error;
  const counts: Record<string, number> = {};
  for (const row of totals.data ?? []) {
    counts[String(row.restaurant_id)] = Number(row.votes) || 0;
  }
  // Without a session the own-rows read returns nothing; totals still show.
  const voted = (mine.data ?? []).map((row) => String(row.restaurant_id));
  return { counts, voted };
}

export function useVotes() {
  return useQuery({
    queryKey: ["votes"],
    queryFn: fetchVotes,
    refetchInterval: 15000,
  });
}

export function useToggleVote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, on }: { slug: string; on: boolean }) => {
      if (!supabase) throw new Error("Unavailable");
      await ensureAnonSession();
      if (on) {
        const { error } = await supabase.from("crw_restaurant_votes").insert({ restaurant_id: slug });
        if (error && !isUniqueViolation(error)) throw error;
      } else {
        const { error } = await supabase.from("crw_restaurant_votes").delete().eq("restaurant_id", slug);
        if (error) throw error;
      }
      return { voted: on };
    },
    onMutate: async ({ slug, on }) => {
      await qc.cancelQueries({ queryKey: ["votes"] });
      const prev = qc.getQueryData<VotesResponse>(["votes"]);
      const base = prev ?? { counts: {}, voted: [] };
      const already = base.voted.includes(slug);
      if (already === on) return { prev };
      qc.setQueryData<VotesResponse>(["votes"], {
        counts: { ...base.counts, [slug]: Math.max(0, (base.counts[slug] ?? 0) + (on ? 1 : -1)) },
        voted: on ? [...base.voted, slug] : base.voted.filter((s) => s !== slug),
      });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["votes"], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["votes"] }),
  });
}

async function fetchFeedback(menuKey: string): Promise<FeedbackResponse> {
  if (!supabase) return { accurate: 0 };
  await ensureAnonSession();
  const [totals, mine] = await Promise.all([
    supabase.from("crw_accuracy_counts").select("confirmations").eq("menu_key", menuKey).maybeSingle(),
    supabase.from("crw_menu_accuracy").select("menu_key").eq("menu_key", menuKey).maybeSingle(),
  ]);
  if (totals.error) throw totals.error;
  return {
    accurate: Number(totals.data?.confirmations) || 0,
    markedAccurate: !!mine.data,
  };
}

/** Feedback for one menu (keyed by menu_key, not the restaurant). */
export function useFeedback(menuKey: string) {
  return useQuery({
    queryKey: ["feedback", menuKey],
    queryFn: () => fetchFeedback(menuKey),
  });
}

export function useSendFeedback(menuKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, message }: { kind: "accurate" | "edit"; message?: string }): Promise<FeedbackResponse> => {
      if (!supabase) throw new Error("Unavailable");
      const prev = qc.getQueryData<FeedbackResponse>(["feedback", menuKey]) ?? { accurate: 0 };
      await ensureAnonSession();
      if (kind === "accurate") {
        const { error } = await supabase.from("crw_menu_accuracy").insert({ menu_key: menuKey });
        if (error && !isUniqueViolation(error)) throw error;
        return { accurate: prev.accurate + (prev.markedAccurate ? 0 : 1), markedAccurate: true };
      }
      const suggestion = (message ?? "").trim();
      if (suggestion.length < 3 || suggestion.length > 1000) {
        throw new Error("Suggestion must be between 3 and 1000 characters.");
      }
      const { error } = await supabase.from("crw_menu_suggestions").insert({ menu_key: menuKey, suggestion });
      if (error) throw error;
      return prev;
    },
    onSuccess: (data, vars) => {
      if (vars.kind === "accurate") qc.setQueryData(["feedback", menuKey], data);
    },
    onSettled: (_data, _err, vars) => {
      if (vars.kind === "accurate") qc.invalidateQueries({ queryKey: ["feedback", menuKey] });
    },
  });
}
