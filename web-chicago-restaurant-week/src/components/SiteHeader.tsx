import { Link, useLocation } from "react-router-dom";

import { cn } from "@/lib/utils";

function Logo() {
  return (
    <svg viewBox="0 0 40 52" className="h-11 w-auto text-cobalt" aria-hidden>
      {/* fork */}
      <path
        d="M4 2v14a7 7 0 0 0 5 6.7V50M9 2v13M14 2v14a7 7 0 0 1-5 6.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* knife */}
      <path d="M30 50V30c-4-1-6-5-6-12 0-9 3-15 8-16v48" fill="currentColor" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function SiteHeader() {
  const { pathname } = useLocation();
  const active = pathname === "/" ? "home" : "rankings";

  const tab = (key: "home" | "rankings", to: string, label: string) => (
    <Link
      to={to}
      className={cn(
        "relative flex h-full items-center px-4 text-[17px] font-semibold transition-colors",
        active === key ? "text-cobalt" : "text-slate hover:text-ink",
      )}
    >
      {label}
      <span
        className={cn(
          "absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-cobalt transition-transform duration-300",
          active === key ? "scale-x-100" : "scale-x-0",
        )}
      />
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1400px] items-stretch gap-6 px-5 md:gap-10 md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Chicago Restaurant Week home">
          <Logo />
          <span className="text-[17px] font-extrabold leading-[1.05] tracking-tight text-ink">
            Chicago
            <br />
            Restaurant
            <br />
            Week
          </span>
        </Link>
        <nav className="flex items-stretch">
          {tab("home", "/", "Home")}
          {tab("rankings", "/rankings", "Rankings")}
        </nav>
      </div>
    </header>
  );
}
