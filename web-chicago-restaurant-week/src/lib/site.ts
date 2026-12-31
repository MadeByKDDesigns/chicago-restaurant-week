import { useSearchParams } from "react-router-dom";

export type SiteMode = "voting" | "showcase";

/**
 * The site's current mode. Defaults to voting while restaurants are still being added;
 * once the data lives in Supabase this will read the `site_settings.mode` row instead.
 * `?mode=showcase` previews the showcase layout without changing anything for visitors.
 */
export const DEFAULT_SITE_MODE: SiteMode = "voting";

export function useSiteMode(): SiteMode {
  const [params] = useSearchParams();
  const q = params.get("mode");
  if (q === "showcase" || q === "voting") return q;
  return DEFAULT_SITE_MODE;
}
