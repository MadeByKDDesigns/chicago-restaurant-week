import { cn } from "@/lib/utils";

type Props = {
  score: number;
  /** Pixel size; omit and size the ring with className (e.g. "w-24 sm:w-32") for a responsive ring. */
  size?: number;
  /** Stroke width in a 100-unit viewBox. */
  stroke?: number;
  tone?: "cobalt" | "violet";
  /** Full ring (rankings table) or a ring filled to the score (dashboards). */
  variant?: "full" | "progress";
  className?: string;
  textClassName?: string;
};

export function ScoreRing({
  score,
  size,
  stroke = 7,
  tone = "cobalt",
  variant = "full",
  className,
  textClassName,
}: Props) {
  const r = (100 - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = variant === "full" ? 1 : Math.max(0, Math.min(1, score / 100));
  const color = tone === "cobalt" ? "hsl(var(--cobalt))" : "hsl(var(--violet))";

  return (
    <div
      className={cn("relative aspect-square shrink-0", className)}
      style={size ? { width: size, height: size, containerType: "inline-size" } : { containerType: "inline-size" }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        {variant === "progress" && (
          <circle cx={50} cy={50} r={r} fill="none" stroke="hsl(var(--track))" strokeWidth={stroke} />
        )}
        <circle
          cx={50}
          cy={50}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <span
        className={cn(
          "tabular absolute inset-0 flex items-center justify-center font-extrabold tracking-tight text-ink",
          textClassName,
        )}
        style={textClassName ? undefined : { fontSize: "36cqw" }}
      >
        {score}
      </span>
    </div>
  );
}
