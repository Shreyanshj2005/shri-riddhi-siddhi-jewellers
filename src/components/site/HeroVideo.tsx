import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Pause,
  Play,
  Star,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatINR, whatsappLink } from "@/lib/format";
import {
  DEFAULT_CONTACT,
  type ContactSettings,
  type HeroSettings,
  type Rate,
} from "@/lib/types";
import { SITE_NAME } from "@/lib/site";

const FALLBACK_POSTER = "/images/seed/hero-poster.jpg";

const QUICK_CATEGORIES = [
  { label: "Diamonds", to: "/diamond-jewellery" },
  { label: "Gold", to: "/gold-jewellery" },
  { label: "Solitaires", to: "/diamond-jewellery", search: { stone: "Solitaire" } },
  { label: "Bridal", to: "/collection/$slug", params: { slug: "bridal-collection" } },
  { label: "Gemstones", to: "/gemstones" },
  { label: "Gifts", to: "/gifts" },
] as const;

type HeroSlide = {
  video_url: string;
  poster_url?: string;
  heading?: string;
  subtitle?: string;
  primary_cta?: string;
  primary_link?: string;
  secondary_cta?: string;
  secondary_link?: string;
};

type HeroWithSlides = HeroSettings & {
  videos?: HeroSlide[];
};

function RateDelta({ current, previous }: { current: number | null; previous: number | null }) {
  if (current == null || previous == null || current === previous) return null;
  const diff = current - previous;
  const up = diff > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[0.62rem] font-medium ${
        up ? "text-emerald-300" : "text-rose-300"
      }`}
    >
      {up ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
      {up ? "+" : ""}
      {formatINR(diff)}
    </span>
  );
}

export function HeroVideo({
  hero,
  rates = [],
  contact = DEFAULT_CONTACT,
}: {
  hero: HeroSettings;
  rates?: Rate[];
  contact?: ContactSettings;
}) {
  const heroData = hero as HeroWithSlides;
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const slides = useMemo<HeroSlide[]>(() => {
    const savedSlides = (heroData.videos ?? []).filter((slide) => slide?.video_url?.trim());
    if (savedSlides.length > 0) return savedSlides;
    if (hero.video_url?.trim()) {
      return [
        {
          video_url: hero.video_url,
          poster_url: hero.poster_url || undefined,
          heading: hero.heading,
          subtitle: hero.subtitle,
          primary_cta: hero.primary_cta,
          primary_link: hero.primary_link,
          secondary_cta: hero.secondary_cta,
          secondary_link: hero.secondary_link,
        },
      ];
    }
    return [];
  }, [
    heroData.videos,
    hero.video_url,
    hero.poster_url,
    hero.heading,
    hero.subtitle,
    hero.primary_cta,
    hero.primary_link,
    hero.secondary_cta,
    hero.secondary_link,
  ]);

  const liveRates = useMemo(
    () =>
      rates.filter(
        (r) =>
          r.current_rate != null &&
          (r.key === "gold_24k" || r.key === "gold_22k" || r.key === "gold_18k" || r.key === "silver"),
      ),
    [rates],
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  const activeSlide = slides[activeIndex] ?? null;
  const poster = activeSlide?.poster_url || hero.poster_url || FALLBACK_POSTER;
  const headingText = activeSlide?.heading || hero.heading || "Elegance That Lasts Forever";
  const subtitleText =
    activeSlide?.subtitle ||
    hero.subtitle ||
    "Discover exquisite jewellery, diamonds and certified gemstones crafted for life's most precious moments.";

  const waConcierge = whatsappLink(
    contact.whatsapp,
    `Hello ${SITE_NAME}, I would like to book a private jewellery viewing at your Sultanpur showroom.`,
  );

  useEffect(() => {
    setActiveIndex((current) => (slides.length === 0 ? 0 : Math.min(current, slides.length - 1)));
  }, [slides.length]);

  useEffect(() => {
    setReady(false);
  }, [activeIndex]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
  }, [muted, activeIndex]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (paused) {
      el.pause();
    } else {
      el.play().catch(() => {});
    }
  }, [paused, activeIndex]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  function previousSlide() {
    setActiveIndex((current) =>
      slides.length ? (current - 1 + slides.length) % slides.length : 0,
    );
  }

  function nextSlide() {
    setActiveIndex((current) => (slides.length ? (current + 1) % slides.length : 0));
  }

  function togglePlayPause() {
    setPaused((v) => !v);
  }

  function toggleMute() {
    setMuted((v) => !v);
  }

  function scrollToRates() {
    const target = document.getElementById("rates-section");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollBy({ top: window.innerHeight * 0.85, behavior: "smooth" });
    }
  }

  // Split headline for subtle gold accent on the last word
  const words = headingText.trim().split(/\s+/);
  const accentWord = words.length > 2 ? words.pop() : null;
  const leadHeading = words.join(" ");

  return (
    <section className="relative isolate min-h-[92svh] w-full overflow-hidden bg-ink text-ink-foreground flex flex-col">
      {/* Poster / fallback */}
      <img
        src={poster}
        alt=""
        width={1920}
        height={1080}
        fetchPriority="high"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
          activeSlide && ready ? "opacity-0" : "opacity-100 animate-ken-burns"
        }`}
      />

      {/* Active video */}
      {activeSlide && (
        <video
          ref={videoRef}
          key={activeSlide.video_url}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            ready ? "opacity-100" : "opacity-0"
          }`}
          src={activeSlide.video_url}
          poster={poster}
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="auto"
          onCanPlay={() => setReady(true)}
          onError={() => setReady(false)}
          aria-hidden
        />
      )}

      {/* Layered luxury scrims */}
      <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/25 to-ink/90" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/35 to-ink/20" />
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background:
            "radial-gradient(circle at 75% 22%, oklch(0.76 0.1 82 / 0.28), transparent 45%)",
        }}
      />

      {/* Subtle architectural champagne corner frames */}
      <div className="pointer-events-none absolute inset-4 hidden sm:block lg:inset-7">
        <span className="absolute left-0 top-0 h-8 w-8 border-l border-t border-gold/45" />
        <span className="absolute right-0 top-0 h-8 w-8 border-r border-t border-gold/45" />
        <span className="absolute bottom-14 left-0 h-8 w-8 border-b border-l border-gold/30" />
        <span className="absolute bottom-14 right-0 h-8 w-8 border-b border-r border-gold/30" />
      </div>

      {/* Main content */}
      <div className="container-luxe relative z-10 flex flex-1 items-center py-24 lg:py-28">
        <div className="grid w-full items-end gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left: Editorial headline & CTAs */}
          <div key={`${activeIndex}-content`} className="lg:col-span-7 animate-fade-up">
            <div className="inline-flex items-center gap-3 rounded-full border border-gold/35 bg-ink/40 px-4 py-1.5 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-gold animate-gold-pulse" />
              <span className="text-[0.62rem] font-medium uppercase tracking-[0.28em] text-gold-soft">
                Sultanpur&apos;s Signature Atelier
              </span>
            </div>

            <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 font-serif text-lg sm:text-2xl lg:text-[1.7rem] font-medium uppercase tracking-[0.2em] text-gold-soft">
              <span>Shri Riddhi Siddhi Jewellers</span>
              <span className="text-gold text-sm">◆</span>
              <span className="hidden sm:inline font-sans text-[0.65rem] tracking-[0.28em] text-ink-foreground/65">
                Est. Legacy
              </span>
            </p>

            <h1 className="mt-3 font-serif text-[2.7rem] leading-[1.03] sm:text-6xl lg:text-[4.6rem]">
              {leadHeading}{" "}
              {accentWord && (
                <span className="italic text-gold-gradient">{accentWord}</span>
              )}
            </h1>

            <p className="mt-6 max-w-xl text-[0.95rem] leading-relaxed text-ink-foreground/80 sm:text-base">
              {subtitleText}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button asChild variant="gold" size="xl" className="group">
                <Link to={activeSlide?.primary_link || hero.primary_link || "/jewellery"}>
                  {activeSlide?.primary_cta || hero.primary_cta || "Explore Collection"}
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>

              <Button asChild variant="outline-ivory" size="xl">
                <Link to={activeSlide?.secondary_link || hero.secondary_link || "/contact"}>
                  {activeSlide?.secondary_cta || hero.secondary_cta || "Visit Our Showroom"}
                </Link>
              </Button>
            </div>

            {/* Trust badges */}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.68rem] uppercase tracking-[0.2em] text-ink-foreground/70">
              <Link
                to="/reviews"
                className="inline-flex items-center gap-1.5 text-ink-foreground transition hover:text-gold"
              >
                <span className="flex text-gold">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-current" />
                  ))}
                </span>
                <span>{contact.rating || "5.0"} Google</span>
                <span className="text-ink-foreground/50">({contact.review_count || "177+"})</span>
              </Link>
              <span className="hidden h-3 w-px bg-white/25 sm:inline-block" />
              <span>BIS Hallmarked Gold</span>
              <span className="hidden h-3 w-px bg-white/25 sm:inline-block" />
              <span>IGI / GIA Certified</span>
            </div>
          </div>

          {/* Right: Live Glass Concierge & Rates Card */}
          <div className="lg:col-span-5 lg:pl-8">
            <div className="ml-auto max-w-md border border-gold/30 bg-ink/55 p-6 shadow-[0_30px_80px_-25px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[0.6rem] font-medium uppercase tracking-[0.3em] text-gold">
                    Live Bullion Desk
                  </p>
                  <p className="mt-1 font-serif text-xl text-ink-foreground">
                    Today&apos;s Gold &amp; Silver
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[0.58rem] font-medium uppercase tracking-[0.2em] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-gold-pulse" />
                  Live
                </span>
              </div>

              {liveRates.length > 0 ? (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {liveRates.map((r) => (
                    <div
                      key={r.key}
                      className="border border-white/10 bg-white/[0.04] p-3 transition hover:border-gold/40"
                    >
                      <p className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-foreground/60">
                        {r.label}
                      </p>
                      <div className="mt-1 flex items-baseline gap-1">
                        <span className="font-serif text-xl text-ink-foreground">
                          {formatINR(r.current_rate)}
                        </span>
                        <span className="text-[0.6rem] text-ink-foreground/50">/g</span>
                      </div>
                      <div className="mt-0.5 min-h-[14px]">
                        <RateDelta current={r.current_rate} previous={r.previous_rate} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-xs text-ink-foreground/65">
                  Daily BIS hallmarked gold and certified diamond rates updated from our Sultanpur showroom.
                </p>
              )}

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={scrollToRates}
                  className="inline-flex h-10 items-center justify-center gap-1.5 border border-gold/40 bg-gold/15 px-3 text-[0.64rem] font-medium uppercase tracking-[0.2em] text-gold-soft transition hover:bg-gold hover:text-ink"
                >
                  Rate Calculator
                </button>
                <a
                  href={waConcierge}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 border border-white/20 bg-white/5 px-3 text-[0.64rem] font-medium uppercase tracking-[0.2em] text-ink-foreground transition hover:border-gold/50 hover:bg-white/10"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Concierge
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom dock: Quick categories + video controls */}
      <div className="relative z-20 border-t border-white/10 bg-ink/60 backdrop-blur-md">
        <div className="container-luxe flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Quick Category Pills */}
          <nav
            aria-label="Quick collections"
            className="flex flex-1 items-center gap-2 overflow-x-auto hide-scrollbar py-0.5"
          >
            {QUICK_CATEGORIES.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                params={"params" in item ? (item.params as never) : undefined}
                search={"search" in item ? (item.search as never) : undefined}
                className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[0.62rem] font-medium uppercase tracking-[0.2em] text-ink-foreground/85 transition hover:border-gold/60 hover:bg-gold/15 hover:text-gold-soft"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Media & Slide Controls */}
          <div className="flex items-center gap-2">
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={previousSlide}
                  aria-label="Previous hero video"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:border-gold/60 hover:bg-white/15"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 px-1">
                  {slides.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Go to hero slide ${index + 1}`}
                      className="relative h-1.5 w-7 overflow-hidden rounded-full bg-white/25"
                    >
                      {index === activeIndex && (
                        <span
                          key={`${activeIndex}-${paused}`}
                          className={`absolute inset-0 origin-left bg-gold ${
                            paused ? "scale-x-100" : "animate-progress-line"
                          }`}
                        />
                      )}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next hero video"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:border-gold/60 hover:bg-white/15"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {activeSlide && (
              <>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={paused ? "Play hero video" : "Pause hero video"}
                  title={paused ? "Play video" : "Pause video"}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:border-gold/60 hover:bg-white/15"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute hero video" : "Mute hero video"}
                  title={muted ? "Unmute video" : "Mute video"}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:border-gold/60 hover:bg-white/15"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={scrollToRates}
              aria-label="Scroll to rates and offers"
              className="hidden h-8 items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 text-[0.6rem] uppercase tracking-[0.2em] text-white/80 transition hover:border-gold/60 hover:text-gold-soft sm:inline-flex"
            >
              Scroll
              <ArrowDown className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
