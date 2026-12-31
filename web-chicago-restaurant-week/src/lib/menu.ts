/**
 * Word-level comparison between a Restaurant Week dish description and its
 * closest regular-menu dish description, used for the violet shared-word
 * underlines on the restaurant page. Pairing itself comes precomputed from
 * Supabase (closest_regular_item), so this only finds shared words.
 */

const normWord = (s: string) => s.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");

/** Words (3+ characters) that appear in both texts, normalized lowercase. */
export function sharedWords(a: string, b: string): Set<string> {
  const wordsOf = (text: string) =>
    new Set(
      text
        .split(/\s+/)
        .map(normWord)
        .filter((w) => w.length >= 3),
    );
  const wa = wordsOf(a);
  const wb = wordsOf(b);
  return new Set([...wa].filter((w) => wb.has(w)));
}

export const isSharedWord = (shared: Set<string>, token: string) =>
  shared.has(normWord(token));
