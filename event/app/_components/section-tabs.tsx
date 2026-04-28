"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  { id: "about", label: "Experience" },
  { id: "highlights", label: "Itinerary" },
  { id: "moments", label: "Moments" },
  { id: "hosted", label: "Hosted" },
  { id: "venue", label: "Setting" },
  { id: "tickets", label: "Reserve" },
];

export function SectionTabs() {
  const [active, setActive] = useState<string>("about");

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => !!el,
    );
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-30% 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <nav className="sticky top-20 sm:top-24 z-30 bg-cream/85 backdrop-blur border-y border-gold/15">
      <div className="mx-auto max-w-7xl px-4 sm:px-12">
        <ul className="flex gap-3 sm:gap-10 overflow-x-auto no-scrollbar">
          {SECTIONS.map((s) => {
            const isActive = active === s.id;
            return (
              <li key={s.id} className="shrink-0">
                <a
                  href={`#${s.id}`}
                  className={`inline-block py-4 px-1 font-caps text-[10px] sm:text-[11px] tracking-[0.38em] uppercase transition border-b ${
                    isActive
                      ? "text-rose-deep border-rose-deep"
                      : "text-ink/45 border-transparent hover:text-ink"
                  }`}
                >
                  {s.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
