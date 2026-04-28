"use client";

import { useEffect, useState } from "react";
import { Logo } from "./logo";

export function CinematicNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function on() {
      setScrolled(window.scrollY > 80);
    }
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-cream/95 backdrop-blur-md border-b border-gold/20"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 h-20 sm:h-24 flex items-center justify-between">
        <a
          href="#"
          aria-label="Home"
          className={`block transition-opacity duration-300 ${scrolled ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        >
          <Logo size="sm" />
        </a>
        <a
          href="#tickets"
          className={`inline-flex items-center rounded-full px-5 sm:px-7 py-2 sm:py-2.5 font-medium text-[10px] sm:text-[11px] tracking-[0.32em] uppercase transition-all ${
            scrolled
              ? "bg-rose-deep text-cream hover:bg-rose shadow-[0_8px_22px_-8px_rgba(114,47,55,0.55)]"
              : "border border-cream/70 text-cream hover:bg-cream hover:text-rose-deep backdrop-blur-sm"
          }`}
        >
          Reserve
        </a>
      </div>
    </header>
  );
}
