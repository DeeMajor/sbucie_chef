import { redirect } from "next/navigation";
import { getEventBySlug, getInventory } from "@/lib/supabase";
import { formatEventDate, formatEventTimeRange, formatZAR } from "@/lib/format";
import { CheckoutForm } from "./_components/checkout-form";
import { StickyBuyBar } from "./_components/sticky-buy-bar";
import { SectionTabs } from "./_components/section-tabs";
import { CinematicNav } from "./_components/cinematic-nav";
import { Logo } from "./_components/logo";

const EVENT_SLUG = process.env.NEXT_PUBLIC_EVENT_SLUG ?? "bloom-evolve";
const VENUE_QUERY = "Hillcrest, KwaZulu-Natal, South Africa";

export const dynamic = "force-dynamic";

export default async function Page() {
  const ev = await getEventBySlug(EVENT_SLUG);
  if (!ev) redirect("/sold-out");
  const inv = await getInventory(EVENT_SLUG);
  const remaining = inv?.remaining ?? ev.capacity;
  const soldOut = remaining <= 0;
  const priceSet = ev.price_cents > 0;
  const priceLabel = priceSet ? `${formatZAR(ev.price_cents)} per guest` : "Pricing soon";

  return (
    <main className="bg-cream text-ink">
      <CinematicNav />

      <CinematicHero
        title={ev.title}
        subtitle={ev.subtitle}
        date={formatEventDate(ev.starts_at)}
        time={formatEventTimeRange(ev.starts_at, ev.ends_at)}
        venue={ev.venue ?? "Hillcrest, KZN"}
      />

      <FactStrip
        date={formatEventDate(ev.starts_at)}
        time={formatEventTimeRange(ev.starts_at, ev.ends_at)}
        venue={ev.venue ?? "Hillcrest, KZN"}
        priceLabel={priceLabel}
        priceSet={priceSet}
        soldOut={soldOut}
      />

      <SectionTabs />

      <Section id="about" eyebrow="The Experience">
        <PullQuote>
          A day where she is the centre of everything — pampered, celebrated, poured into.
        </PullQuote>
        <div className="mt-16 grid lg:grid-cols-[1fr_1.4fr] gap-12 lg:gap-20 items-start">
          <h2 className="font-display text-rose-deep text-4xl sm:text-5xl leading-[1.05]">
            A Mother&apos;s Day, refined.
          </h2>
          <div className="space-y-6 text-ink/75 text-[17px] leading-[1.85] font-light">
            <p>
              Bloom &amp; Evolve gathers an intimate circle of mothers in Hillcrest for a curated
              afternoon by Chef Sbucie Hospitality — three considered courses, a live band, an
              on-site massage, a luxury Mercedes-Benz test drive, and surprise guest speakers
              chosen to lift her up.
            </p>
            <p>
              Doors open at 10:00. Seating is limited so each guest receives the level of care
              this day demands. Dress to feel beautiful. Soft pastels, florals, and your
              favourite hat all welcome.
            </p>
          </div>
        </div>
      </Section>

      <DarkSection id="highlights" eyebrow="The Day, in Detail">
        <h2 className="font-display text-cream text-5xl sm:text-7xl leading-[1] max-w-3xl">
          Eight moments,
          <br />
          one afternoon.
        </h2>
        <ul className="mt-16 grid sm:grid-cols-2 gap-x-12 gap-y-8 max-w-4xl">
          {[
            { n: "01", t: "Three-course meal", d: "A seasonal menu by Chef Sbucie" },
            { n: "02", t: "Live band", d: "Soulful afternoon performance" },
            { n: "03", t: "On-site massage", d: "Twenty pampering minutes" },
            { n: "04", t: "Mercedes-Benz", d: "Luxury test drive experience" },
            { n: "05", t: "G.H. Mumm pour", d: "Welcome glass on arrival" },
            { n: "06", t: "Inverroche", d: "Curated tasting moment" },
            { n: "07", t: "Surprise speakers", d: "Voices chosen to inspire" },
            { n: "08", t: "Parting gift", d: "A keepsake personally signed" },
          ].map((it) => (
            <li key={it.n} className="border-t border-cream/15 pt-4 group">
              <div className="flex items-baseline gap-4">
                <span className="font-caps text-gold/80 text-[11px] tracking-[0.32em]">
                  {it.n}
                </span>
                <div>
                  <p className="font-display text-cream text-2xl">{it.t}</p>
                  <p className="text-cream/55 text-sm mt-1 font-light">{it.d}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-20">
          <p className="font-caps text-gold/80 text-[10px] tracking-[0.45em] uppercase">
            Proudly partnered with
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-12 gap-y-4">
            {["Mercedes-Benz", "Inverroche", "G.H. Mumm"].map((p, i) => (
              <span key={p} className="flex items-center gap-x-12">
                <span className="font-display text-cream/90 text-3xl sm:text-4xl">{p}</span>
                {i < 2 ? <span aria-hidden className="text-gold/70 text-2xl">·</span> : null}
              </span>
            ))}
          </div>
        </div>
      </DarkSection>

      <GallerySection />

      <Section id="hosted" eyebrow="Hosted by">
        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-12 lg:gap-20 items-start">
          <h2 className="font-display text-rose-deep text-4xl sm:text-5xl leading-[1.05]">
            MC Khulekani Mbambo
          </h2>
          <div className="text-ink/75 text-[17px] leading-[1.85] font-light space-y-5">
            <p>
              Master of ceremonies for the afternoon. Surprise guest speakers — to be announced
              closer to the day — chosen for the soft strength of their stories.
            </p>
            <div className="flex items-center gap-3 mt-8">
              <span className="h-px w-8 bg-gold" />
              <span className="font-caps text-rose-deep text-[10px] tracking-[0.45em] uppercase">
                Surprise speakers · TBA
              </span>
            </div>
          </div>
        </div>
      </Section>

      <DarkSection id="venue" eyebrow="The Setting">
        <div className="grid lg:grid-cols-[1fr_1.2fr] gap-12 lg:gap-16 items-start">
          <div>
            <h2 className="font-display text-cream text-5xl sm:text-6xl leading-[1.05]">
              Hillcrest, KZN
            </h2>
            <p className="mt-8 text-cream/65 text-[16px] leading-[1.85] font-light max-w-md">
              Exact address shared with ticket holders 48 hours before the event. Plenty of
              secure on-site parking. Wheelchair accessible.
            </p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE_QUERY)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-10 inline-flex items-center gap-3 font-caps text-gold text-[11px] tracking-[0.32em] uppercase hover:text-cream transition"
            >
              Open in Google Maps
              <span aria-hidden>↗</span>
            </a>
          </div>
          <div className="rounded-sm overflow-hidden border border-cream/10 aspect-[4/3] sm:aspect-[16/10] grayscale-[20%]">
            <iframe
              title="Venue location"
              src={`https://www.google.com/maps?q=${encodeURIComponent(VENUE_QUERY)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
        </div>
      </DarkSection>

      <Section id="tickets" eyebrow="Reserve" alt>
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-display text-rose-deep text-5xl sm:text-7xl leading-[1] mb-8">
            You deserve this.
          </h2>
          <p className="text-ink/65 text-[15px] mb-12 font-light">
            {priceSet
              ? `${formatZAR(ev.price_cents)} per guest · ${remaining} of ${ev.capacity} seats remaining`
              : "Pricing announcement imminent."}
          </p>
          {soldOut ? (
            <SoldOutCard />
          ) : priceSet ? (
            <CheckoutForm priceCents={ev.price_cents} max={Math.min(remaining, 10)} />
          ) : (
            <ComingSoonCard />
          )}
        </div>
      </Section>

      <PolicySection />
      <OrganiserCard />
      <Footer />

      <StickyBuyBar priceLabel={priceLabel} soldOut={soldOut} />
    </main>
  );
}

/* ──────────────────── HERO ──────────────────── */

function CinematicHero({
  title,
  subtitle,
  date,
  time,
  venue,
}: {
  title: string;
  subtitle: string | null;
  date: string;
  time: string;
  venue: string;
}) {
  return (
    <section className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-ink">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/bloom-evolve/hero.jpg"
        alt="Bloom & Evolve — high tea spread with Mercedes-Benz"
        className="absolute inset-0 w-full h-full object-cover object-center scale-105"
      />
      {/* cinematic gradient stack */}
      <div className="absolute inset-0 bg-gradient-to-b from-ink/40 via-ink/30 to-ink/85" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/60 via-transparent to-transparent" />
      {/* live film grain */}
      <span aria-hidden className="film-grain" />

      {/* gold filigree corners */}
      <span className="absolute top-28 sm:top-32 left-8 sm:left-12 w-12 h-12 border-t border-l border-gold/40" />
      <span className="absolute top-28 sm:top-32 right-8 sm:right-12 w-12 h-12 border-t border-r border-gold/40" />
      <span className="absolute bottom-12 left-8 sm:left-12 w-12 h-12 border-b border-l border-gold/40" />
      <span className="absolute bottom-12 right-8 sm:right-12 w-12 h-12 border-b border-r border-gold/40" />

      <div className="relative z-10 h-full flex flex-col px-6 sm:px-12 max-w-7xl mx-auto">
        {/* Logo top of hero — sits below fixed nav */}
        <div className="pt-28 sm:pt-32 flex justify-center">
          <div className="relative">
            {/* soft radial glow behind logo to blend with hero */}
            <span
              aria-hidden
              className="absolute inset-0 -m-12 sm:-m-16 rounded-full bg-cream/35 blur-3xl"
            />
            <Logo
              size="xl"
              className="relative opacity-70 drop-shadow-[0_4px_18px_rgba(0,0,0,0.4)]"
            />
          </div>
        </div>

        {/* Spacer pushes title to bottom */}
        <div className="flex-1" />

        <div className="pb-16 sm:pb-24">
          <p className="text-gold text-[10px] sm:text-xs tracking-[0.6em] uppercase mb-6 font-medium">
            presents
          </p>
          <h1 className="font-display font-medium text-cream leading-[0.95] text-[16vw] sm:text-[11vw] lg:text-[8.5rem] tracking-tight">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-6 sm:mt-8 text-cream/85 text-[11px] sm:text-[13px] tracking-[0.42em] uppercase font-medium">
              {subtitle}
            </p>
          ) : null}
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-cream/85">
            <span className="font-display text-xl sm:text-2xl">{date}</span>
            <span className="hidden sm:inline-block w-1 h-1 rotate-45 bg-gold" aria-hidden />
            <span className="font-display text-xl sm:text-2xl">{time}</span>
            <span className="hidden sm:inline-block w-1 h-1 rotate-45 bg-gold" aria-hidden />
            <span className="font-display text-xl sm:text-2xl">{venue}</span>
          </div>
        </div>
      </div>

      {/* scroll cue */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-cream/50">
        <span className="font-caps text-[9px] tracking-[0.5em] uppercase">scroll</span>
        <span className="block w-px h-10 bg-gradient-to-b from-cream/60 to-transparent" />
      </div>
    </section>
  );
}

/* ──────────────────── FACT STRIP ──────────────────── */

function FactStrip({
  date,
  time,
  venue,
  priceLabel,
  priceSet,
  soldOut,
}: {
  date: string;
  time: string;
  venue: string;
  priceLabel: string;
  priceSet: boolean;
  soldOut: boolean;
}) {
  return (
    <div className="bg-cream border-b border-gold/15">
      <div className="mx-auto max-w-7xl px-4 sm:px-12 py-6 sm:py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="grid sm:grid-cols-3 gap-6 sm:gap-12 flex-1">
          <FactCell label="Date" value={date} />
          <FactCell label="Time" value={time} />
          <FactCell label="Venue" value={venue} />
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-6 sm:pl-12 sm:border-l sm:border-gold/20">
          <div className="text-right">
            <p className="font-caps text-rose-deep/70 text-[9px] tracking-[0.4em] uppercase">
              From
            </p>
            <p className="font-display text-ink text-xl mt-1">{priceLabel}</p>
          </div>
          {soldOut ? (
            <span className="rounded-full bg-ink text-cream font-caps text-[10px] tracking-[0.3em] uppercase px-5 py-2.5">
              Sold out
            </span>
          ) : (
            <a
              href="#tickets"
              className={`rounded-full font-caps text-[10px] sm:text-[11px] tracking-[0.32em] uppercase px-5 sm:px-7 py-2.5 transition shadow-[0_8px_22px_-10px_rgba(114,47,55,0.55)] ${
                priceSet
                  ? "bg-rose-deep text-cream hover:bg-rose"
                  : "bg-ink/10 text-ink/50 cursor-not-allowed"
              }`}
            >
              {priceSet ? "Reserve" : "Soon"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function FactCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-caps text-rose-deep/70 text-[9px] tracking-[0.4em] uppercase">{label}</p>
      <p className="font-display text-ink text-lg sm:text-xl mt-1 leading-tight">{value}</p>
    </div>
  );
}

/* ──────────────────── SECTIONS ──────────────────── */

function GallerySection() {
  return (
    <section id="moments" className="scroll-mt-24 py-20 sm:py-28 px-6 sm:px-12 bg-cream">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-4 mb-10 sm:mb-14">
          <span className="block w-8 h-px bg-gold" />
          <p className="font-caps text-rose-deep text-[10px] tracking-[0.45em] uppercase">
            Moments
          </p>
        </div>

        <h2 className="font-display text-rose-deep text-4xl sm:text-5xl leading-[1.05] mb-12 max-w-3xl">
          A glimpse of what awaits.
        </h2>

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
          <figure className="relative overflow-hidden rounded-sm aspect-[3/4] sm:aspect-[4/5]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bloom-evolve/gallery-1.jpg"
              alt="Guests enjoying high tea at Bloom & Evolve"
              className="absolute inset-0 w-full h-full object-cover hover:scale-105 transition-transform duration-700"
            />
          </figure>
          <figure className="relative overflow-hidden rounded-sm aspect-[3/4] sm:aspect-[4/5] sm:mt-12">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bloom-evolve/gallery-2.jpg"
              alt="Mother's Day high tea with Mercedes-Benz luxury experience"
              className="absolute inset-0 w-full h-full object-cover hover:scale-105 transition-transform duration-700"
            />
          </figure>
        </div>
      </div>
    </section>
  );
}

function Section({
  id,
  eyebrow,
  alt,
  children,
}: {
  id: string;
  eyebrow: string;
  alt?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-24 py-24 sm:py-36 px-6 sm:px-12 ${alt ? "bg-cream-deep/40" : "bg-cream"}`}
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-4 mb-12 sm:mb-16">
          <span className="block w-8 h-px bg-gold" />
          <p className="font-caps text-rose-deep text-[10px] tracking-[0.45em] uppercase">
            {eyebrow}
          </p>
        </div>
        {children}
      </div>
    </section>
  );
}

function DarkSection({
  id,
  eyebrow,
  children,
}: {
  id: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 py-24 sm:py-36 px-6 sm:px-12 bg-ink text-cream">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-4 mb-12 sm:mb-16">
          <span className="block w-8 h-px bg-gold" />
          <p className="font-caps text-gold text-[10px] tracking-[0.45em] uppercase">{eyebrow}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function PullQuote({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="font-display text-rose-deep text-3xl sm:text-5xl leading-[1.15] max-w-4xl">
      &ldquo;{children}&rdquo;
    </blockquote>
  );
}

/* ──────────────────── PEOPLE / POLICY / FOOTER ──────────────────── */

function PolicySection() {
  return (
    <section className="py-16 px-6 sm:px-12 bg-cream-deep/40">
      <div className="mx-auto max-w-3xl space-y-3">
        <PolicyDetail title="Refund & cancellation policy">
          <p>Tickets are non-refundable but transferable up to 7 days before the event.</p>
          <p>
            In the unlikely case the event is cancelled by the organiser, ticket holders will
            receive a full refund within 14 working days.
          </p>
          <p>Email tickets@sbuciechef.net for any name changes or transfers.</p>
        </PolicyDetail>
        <PolicyDetail title="What to bring & dress code">
          <p>Smart elegant — soft pastels, florals, hats encouraged.</p>
          <p>
            Your QR ticket (in email or printed). Valid ID for the Mercedes-Benz test drive.
          </p>
          <p>An open heart and an empty stomach. Everything else is provided.</p>
        </PolicyDetail>
      </div>
    </section>
  );
}

function PolicyDetail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-gold/20 py-5">
      <summary className="flex items-center justify-between cursor-pointer list-none">
        <span className="font-display text-ink text-xl sm:text-2xl">{title}</span>
        <span className="text-gold text-2xl transition group-open:rotate-45">+</span>
      </summary>
      <div className="mt-5 text-ink/65 text-[15px] leading-relaxed font-light space-y-3">
        {children}
      </div>
    </details>
  );
}

function OrganiserCard() {
  return (
    <section className="py-20 px-6 sm:px-12 bg-cream">
      <div className="mx-auto max-w-3xl flex flex-col items-center text-center">
        <p className="font-caps text-rose-deep text-[10px] tracking-[0.45em] uppercase mb-6">
          Curated by
        </p>
        <Logo size="lg" />
        <p className="mt-8 text-ink/60 text-[15px] leading-relaxed max-w-md font-light">
          Bespoke baking and luxury catering experiences across KwaZulu-Natal. Every gathering
          told as a love letter.
        </p>
        <a
          href="https://sbuciechef.net"
          className="mt-8 font-caps text-rose-deep text-[10px] tracking-[0.4em] uppercase border-b border-rose-deep/40 pb-1 hover:border-rose-deep transition"
        >
          Visit Chef Sbucie →
        </a>
      </div>
    </section>
  );
}

function SoldOutCard() {
  return (
    <div className="rounded-sm bg-white border border-rose-soft/40 p-12 text-center">
      <h3 className="font-display text-3xl text-rose-deep">Sold out</h3>
      <p className="mt-4 text-ink/60">
        Email{" "}
        <a className="text-rose-deep underline underline-offset-4" href="mailto:tickets@sbuciechef.net">
          tickets@sbuciechef.net
        </a>{" "}
        for the waiting list.
      </p>
    </div>
  );
}

function ComingSoonCard() {
  return (
    <div className="rounded-sm bg-white border border-rose-soft/40 p-12 text-center">
      <h3 className="font-display text-3xl text-rose-deep">Tickets opening soon</h3>
      <p className="mt-4 text-ink/60">
        Pricing announcement imminent. Email{" "}
        <a className="text-rose-deep underline underline-offset-4" href="mailto:tickets@sbuciechef.net">
          tickets@sbuciechef.net
        </a>{" "}
        to be the first to know.
      </p>
    </div>
  );
}

function Footer() {
  return (
    <footer className="bg-ink text-cream py-24 px-6 sm:px-12 relative overflow-hidden">
      {/* faint gold rule top */}
      <span className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-px bg-gold" />

      <div className="mx-auto max-w-6xl flex flex-col items-center text-center gap-12">
        <p className="font-caps text-gold text-[10px] tracking-[0.6em] uppercase">
          Celebrate · Connect · Be Pampered
        </p>
        <p className="font-display italic text-cream text-4xl sm:text-6xl leading-tight">
          You deserve this.
        </p>
        <div className="bg-cream/95 rounded-2xl p-5">
          <Logo size="md" />
        </div>
        <p className="text-cream/40 text-[11px] tracking-[0.3em] uppercase">
          © {new Date().getFullYear()} · Chef Sbucie Hospitality
        </p>
      </div>
    </footer>
  );
}
