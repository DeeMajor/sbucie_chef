"use client";

import { useEffect, useState } from "react";

type Props = { priceLabel: string; soldOut?: boolean };

export function StickyBuyBar({ priceLabel, soldOut = false }: Props) {
  const [show, setShow] = useState(false);
  const [hide, setHide] = useState(false);

  useEffect(() => {
    function onScroll() {
      // Show after scrolling past 600px (~hero)
      setShow(window.scrollY > 600);
      // Hide when ticket section is in view
      const tickets = document.getElementById("tickets");
      if (!tickets) return setHide(false);
      const rect = tickets.getBoundingClientRect();
      setHide(rect.top < window.innerHeight && rect.bottom > 0);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (soldOut || !show || hide) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 px-4 pb-4 pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-3xl rounded-2xl bg-ink/95 backdrop-blur shadow-[0_20px_40px_-10px_rgba(0,0,0,0.4)] border border-gold/20 flex items-center justify-between px-5 py-3 gap-4">
        <div className="text-cream">
          <p className="text-[10px] tracking-[0.32em] uppercase text-gold/80">Bloom & Evolve</p>
          <p className="font-display italic text-lg leading-tight">{priceLabel}</p>
        </div>
        <a
          href="#tickets"
          className="rounded-full bg-rose-deep px-6 py-2.5 text-cream text-sm tracking-[0.18em] uppercase hover:bg-rose transition"
        >
          Buy tickets
        </a>
      </div>
    </div>
  );
}
