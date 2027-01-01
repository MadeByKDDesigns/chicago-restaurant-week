import * as React from "react";
import { Info } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const hoverQuery = "(hover: hover) and (pointer: fine)";

/** True on devices with a real hover pointer (mouse/trackpad), false on touch. */
function useHoverCapable(): boolean {
  const [capable, setCapable] = React.useState(() =>
    typeof window !== "undefined" ? window.matchMedia(hoverQuery).matches : true,
  );
  React.useEffect(() => {
    const mq = window.matchMedia(hoverQuery);
    const update = () => setCapable(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return capable;
}

/**
 * Pointer-help bubble with a short summary and an optional longer version
 * behind a "More" link. On mouse devices it opens on hover, and a click pins
 * it open until a second click, a click elsewhere or Escape; on touch
 * devices a hover tooltip would open and close within a single tap, so it
 * toggles on tap instead and stays open until a tap elsewhere.
 */
export function InfoTip({
  label,
  short,
  full,
  className,
  contentClassName,
}: {
  label: string;
  /** Always shown first. */
  short: React.ReactNode;
  /** Shown/appears after clicking "More", when provided. */
  full?: React.ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const hoverCapable = useHoverCapable();
  const [open, setOpen] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  /** Mouse devices only: opened by a click, so it survives the pointer leaving. */
  const [pinned, setPinned] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setExpanded(false);
  };

  const closePinned = () => {
    setPinned(false);
    handleOpenChange(false);
  };

  const button = (
    <button
      type="button"
      aria-label={label}
      aria-expanded={full ? expanded : undefined}
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-2xl text-slate transition-colors hover:text-ink",
        className,
      )}
    >
      <Info className="h-5 w-5" strokeWidth={2.25} />
    </button>
  );

  const body = (
    <>
      {short}
      {full && expanded ? full : null}
      {full ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-block text-[14px] font-semibold text-violet underline underline-offset-4 transition-colors hover:text-ink"
        >
          {expanded ? "Less" : "More"}
        </button>
      ) : null}
    </>
  );

  if (hoverCapable) {
    return (
      <Tooltip
        open={open || pinned}
        onOpenChange={(next) => {
          // A pinned bubble ignores the hover-leave close.
          if (next || !pinned) handleOpenChange(next);
        }}
      >
        <TooltipTrigger
          asChild
          ref={triggerRef}
          // Radix closes tooltips when the trigger is pressed; a click pins instead.
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.preventDefault();
            if (pinned) closePinned();
            else {
              setPinned(true);
              setOpen(true);
            }
          }}
        >
          {button}
        </TooltipTrigger>
        <TooltipContent
          onPointerDownOutside={(e) => {
            if (triggerRef.current?.contains(e.target as Node)) e.preventDefault();
            else closePinned();
          }}
          onEscapeKeyDown={closePinned}
          side="bottom"
          align="start"
          collisionPadding={16}
          className={cn(
            "max-h-[var(--radix-tooltip-content-available-height,80vh)] overflow-y-auto",
            contentClassName,
            expanded && "w-[min(420px,calc(100vw-2.5rem))] max-w-[420px]",
          )}
        >
          {body}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        collisionPadding={16}
        className={cn(
          "max-h-[var(--radix-popover-content-available-height,80vh)] w-[min(400px,calc(100vw-2.5rem))] max-w-[calc(100vw-2.5rem)] overflow-y-auto rounded-xl p-4 text-left",
          contentClassName,
          expanded && "w-[min(420px,calc(100vw-2.5rem))] max-w-[420px]",
        )}
      >
        {body}
      </PopoverContent>
    </Popover>
  );
}
