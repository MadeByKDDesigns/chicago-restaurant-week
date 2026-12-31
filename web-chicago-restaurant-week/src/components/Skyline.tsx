import type { ReactElement } from "react";

import { cn } from "@/lib/utils";

type Building = { x: number; w: number; h: number; top?: "flat" | "spire" | "twin" | "step" | "taper" | "crown" };

const GROUND = 214;

// Hand-placed silhouette, left → right; the tall twin-antenna tower nods to Willis, the taper to Hancock.
const BUILDINGS: Building[] = [
  { x: 6, w: 26, h: 46 },
  { x: 30, w: 22, h: 64, top: "step" },
  { x: 52, w: 18, h: 40 },
  { x: 70, w: 24, h: 104, top: "spire" },
  { x: 96, w: 20, h: 58 },
  { x: 118, w: 26, h: 76, top: "crown" },
  { x: 146, w: 18, h: 44 },
  { x: 166, w: 28, h: 88, top: "step" },
  { x: 196, w: 18, h: 62 },
  { x: 216, w: 22, h: 118, top: "spire" },
  { x: 240, w: 20, h: 70 },
  { x: 262, w: 26, h: 96, top: "crown" },
  { x: 290, w: 20, h: 54 },
  { x: 312, w: 24, h: 80 },
  { x: 338, w: 18, h: 50 },
  { x: 358, w: 26, h: 124, top: "spire" },
  { x: 386, w: 22, h: 72, top: "step" },
  { x: 410, w: 24, h: 110, top: "taper" },
  { x: 436, w: 18, h: 58 },
  { x: 456, w: 34, h: 196, top: "twin" },
  { x: 492, w: 20, h: 84 },
  { x: 514, w: 16, h: 52 },
];

function BuildingShape({ b }: { b: Building }) {
  const top = GROUND - b.h;
  const right = b.x + b.w;
  const windows: ReactElement[] = [];
  const cols = Math.max(2, Math.floor(b.w / 7));
  for (let y = top + 10; y < GROUND - 8; y += 8) {
    for (let c = 0; c < cols; c += 1) {
      const wx = b.x + 4 + c * ((b.w - 8) / cols);
      windows.push(<line key={`${y}-${c}`} x1={wx} y1={y} x2={wx + (b.w - 8) / cols - 2.5} y2={y} />);
    }
  }

  let outline = `M${b.x},${GROUND} V${top} H${right} V${GROUND}`;
  const extras: ReactElement[] = [];
  if (b.top === "spire") {
    const mid = b.x + b.w / 2;
    extras.push(<path key="s" d={`M${mid - 5},${top} V${top - 10} H${mid + 5} V${top} M${mid},${top - 10} V${top - 28}`} />);
  } else if (b.top === "twin") {
    extras.push(
      <path
        key="t"
        d={`M${b.x + 4},${top} V${top - 10} H${right - 4} V${top} M${b.x + 9},${top - 10} V${top - 36} M${right - 9},${top - 10} V${top - 30}`}
      />,
    );
    extras.push(<path key="t2" d={`M${b.x - 4},${GROUND - 70} H${b.x} M${right},${GROUND - 110} H${right + 4}`} />);
  } else if (b.top === "step") {
    extras.push(<path key="st" d={`M${b.x + 4},${top} V${top - 8} H${right - 4} V${top}`} />);
  } else if (b.top === "taper") {
    outline = `M${b.x},${GROUND} L${b.x + 4},${top} H${right - 4} L${right},${GROUND}`;
    const mid = b.x + b.w / 2;
    extras.push(<path key="tp" d={`M${mid - 4},${top} V${top - 18} M${mid + 4},${top} V${top - 18}`} />);
    extras.push(<path key="x" d={`M${b.x + 3},${top + 20} L${right - 3},${top + 50} M${right - 3},${top + 20} L${b.x + 3},${top + 50}`} />);
  } else if (b.top === "crown") {
    const mid = b.x + b.w / 2;
    extras.push(<path key="c" d={`M${b.x + 3},${top} L${mid},${top - 14} L${right - 3},${top}`} />);
  }

  return (
    <g>
      <path d={outline} className="fill-white" />
      <g strokeWidth={1.1} opacity={0.75}>
        {windows}
      </g>
      <path d={outline} fill="none" />
      {extras}
    </g>
  );
}

function FerrisWheel({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const spokes = Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2);
  return (
    <g className="origin-center">
      <g style={{ transformOrigin: `${cx}px ${cy}px` }} className="motion-safe:animate-[spin_60s_linear_infinite]">
        <circle cx={cx} cy={cy} r={r} className="fill-white" />
        <circle cx={cx} cy={cy} r={r} fill="none" />
        <circle cx={cx} cy={cy} r={r - 5} fill="none" strokeWidth={1} />
        {spokes.map((a, k) => (
          <g key={k}>
            <line x1={cx} y1={cy} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} strokeWidth={1} />
            <rect x={cx + Math.cos(a) * r - 2.5} y={cy + Math.sin(a) * r - 2.5} width={5} height={5} rx={1} className="fill-white" />
          </g>
        ))}
        <circle cx={cx} cy={cy} r={3} className="fill-current" />
      </g>
      <path d={`M${cx},${cy} L${cx - 18},${GROUND} M${cx},${cy} L${cx + 18},${GROUND}`} strokeWidth={2} />
    </g>
  );
}

export function Skyline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 220"
      preserveAspectRatio="xMaxYMax meet"
      className={cn("text-cobalt", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {BUILDINGS.map((b, k) => (
        <BuildingShape key={k} b={b} />
      ))}
      <FerrisWheel cx={584} cy={160} r={46} />
      <line x1={0} y1={GROUND} x2={640} y2={GROUND} strokeWidth={2} />
    </svg>
  );
}
