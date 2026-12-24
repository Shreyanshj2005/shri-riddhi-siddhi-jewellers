import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Calculator,
  Gem,
  IndianRupee,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  DEFAULT_CONTACT,
  type ContactSettings,
  type Rate,
  type Review,
} from "@/lib/types";
import { formatDateShort, formatINR, whatsappLink } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SITE_NAME } from "@/lib/site";

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  tone = "light",
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  align?: "center" | "left";
  tone?: "light" | "dark";
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-10 lg:mb-14 flex flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start text-left",
        action && "sm:flex-row sm:items-end sm:justify-between",
      )}
    >
      <div className={cn(align === "center" ? "items-center text-center" : "items-start")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2
          className={cn(
            "font-serif text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.1]",
            align === "center" ? "gold-rule-center" : "gold-rule",
            tone === "dark" && "text-ink-foreground",
          )}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={cn(
              "mt-4 max-w-xl text-sm sm:text-[0.95rem] leading-relaxed",
              tone === "dark" ? "text-ink-muted" : "text-muted-foreground",
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function ViewAllLink({
  to,
  search,
  params,
  label = "View All",
  tone = "light",
}: {
  to: string;
  search?: Record<string, unknown>;
  params?: Record<string, string>;
  label?: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      to={to}
      search={search as never}
      params={params as never}
      className={cn(
        "group inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.25em] whitespace-nowrap",
        tone === "dark" ? "text-gold" : "text-foreground hover:text-gold",
      )}
    >
      {label} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export function ImageTile({
  img,
  title,
  subtitle,
  to,
  search,
  params,
  className,
  aspect = "aspect-[4/5]",
}: {
  img: string;
  title: string;
  subtitle?: string;
  to: string;
  search?: Record<string, unknown>;
  params?: Record<string, string>;
  className?: string;
  aspect?: string;
}) {
  return (
    <Link
      to={to}
      search={search as never}
      params={params as never}
      className={cn("group relative block overflow-hidden bg-muted", aspect, className)}
    >
      <img
        src={img}
        alt={title}
        loading="lazy"
        width={800}
        height={1000}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 lg:p-7 text-ink-foreground">
        {subtitle && <p className="eyebrow mb-1.5">{subtitle}</p>}
        <p className="font-serif text-xl lg:text-2xl">{title}</p>
        <span className="mt-3 inline-flex items-center gap-2 text-[0.62rem] uppercase tracking-[0.25em] text-gold opacity-0 -translate-y-1 transition-all duration-500 group-hover:opacity-100 group-hover:translate-y-0">
          Shop now <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}

export function WhyUs({ items }: { items: { title: string; text: string }[] }) {
  const icons = [ShieldCheck, Award, Gem, IndianRupee];
  return (
    <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
      {items.map((it, i) => {
        const Icon = icons[i % icons.length]!;
        return (
          <div key={it.title} className="bg-background p-8 lg:p-10">
            <Icon className="h-6 w-6 text-gold" strokeWidth={1.25} />
            <p className="mt-5 font-serif text-xl">{it.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.text}</p>
          </div>
        );
      })}
    </div>
  );
}

export function ReviewCard({ r }: { r: Review }) {
  return (
    <figure className="flex h-full flex-col border border-border bg-card p-7">
      <div className="flex text-gold">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={cn("h-3.5 w-3.5", i < r.rating ? "fill-current" : "opacity-30")} />
        ))}
      </div>
      <blockquote className="mt-4 flex-1 font-serif text-lg leading-relaxed">“{r.review_text}”</blockquote>
      <figcaption className="mt-5 flex items-center justify-between text-xs">
        <span className="font-medium tracking-wide">{r.customer_name}</span>
        <span className="text-muted-foreground">
          {r.source}
          {r.review_date ? ` · ${formatDateShort(r.review_date)}` : ""}
        </span>
      </figcaption>
    </figure>
  );
}

export function RateStrip({
  rates,
  contact = DEFAULT_CONTACT,
}: {
  rates: Rate[];
  contact?: ContactSettings;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [metalKey, setMetalKey] = useState("gold_22k");
  const [weight, setWeight] = useState("10");
  const [diamondCarat, setDiamondCarat] = useState("0");
  const [makingPct, setMakingPct] = useState("8");

  const metalRates = useMemo(
    () =>
      rates.filter(
        (r) =>
          r.current_rate != null &&
          (r.key === "gold_24k" || r.key === "gold_22k" || r.key === "gold_18k" || r.key === "silver"),
      ),
    [rates],
  );

  const diamondPerCarat = useMemo(
    () => Number(rates.find((r) => r.key === "diamond_per_carat")?.current_rate ?? 0),
    [rates],
  );
  const diamondStart = useMemo(
    () => Number(rates.find((r) => r.key === "diamond_start")?.current_rate ?? 0),
    [rates],
  );

  const selectedRate = metalRates.find((r) => r.key === metalKey) ?? metalRates[0] ?? null;
  const g = Math.max(0, Number(weight) || 0);
  const ct = Math.max(0, Number(diamondCarat) || 0);
  const mk = Math.max(0, Number(makingPct) || 0);
  const metalValue = selectedRate ? Math.round(Number(selectedRate.current_rate ?? 0) * g) : 0;
  const diamondValue = Math.round(diamondPerCarat * ct);
  const makingValue = Math.round((metalValue * mk) / 100);
  const estimateTotal = metalValue + diamondValue + makingValue;

  const waEstimate = whatsappLink(
    contact.whatsapp,
    `Hello ${SITE_NAME}, I used the live rate calculator:\n- Metal: ${selectedRate?.label ?? metalKey} (${g}g)\n- Diamond: ${ct} ct\n- Estimated Making (${mk}%): ${formatINR(makingValue)}\n- Total Estimate: ${formatINR(estimateTotal)}\nPlease share final showroom pricing.`,
  );

  async function refreshRates() {
    setRefreshing(true);
    try {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["home"] }),
        qc.invalidateQueries({ queryKey: ["rates"] }),
      ]);
    } finally {
      window.setTimeout(() => setRefreshing(false), 450);
    }
  }

  if (!metalRates.length) return null;

  return (
    <section
      id="rates-section"
      className="relative border-y border-gold/25 bg-gradient-to-r from-champagne/55 via-background to-champagne/55"
    >
      <div className="container-luxe flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="inline-flex items-center gap-2 eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-gold animate-gold-pulse" />
            Today&apos;s Live Rates
          </span>

          {metalRates.map((r) => {
            const diff =
              r.current_rate != null && r.previous_rate != null
                ? r.current_rate - r.previous_rate
                : 0;
            return (
              <span key={r.key} className="inline-flex items-baseline gap-1.5">
                <span className="text-muted-foreground">{r.label}</span>
                <span className="font-medium text-foreground">{formatINR(r.current_rate)}</span>
                <span className="text-[0.6rem] text-muted-foreground">/g</span>
                {diff !== 0 && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 text-[0.6rem] font-medium",
                      diff > 0 ? "text-emerald-700" : "text-rose-700",
                    )}
                  >
                    {diff > 0 ? (
                      <TrendingUp className="h-2.5 w-2.5" />
                    ) : (
                      <TrendingDown className="h-2.5 w-2.5" />
                    )}
                    {diff > 0 ? "+" : ""}
                    {formatINR(diff)}
                  </span>
                )}
              </span>
            );
          })}

          {diamondStart > 0 && (
            <span className="hidden items-baseline gap-1.5 xl:inline-flex">
              <span className="text-muted-foreground">Diamonds from</span>
              <span className="font-medium text-foreground">{formatINR(diamondStart)}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshRates}
            aria-label="Refresh live rates"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:border-gold hover:text-gold"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
          <Button
            type="button"
            size="sm"
            variant="luxe"
            className="h-8 gap-1.5 px-3 text-[0.62rem] uppercase tracking-[0.18em]"
            onClick={() => setOpen(true)}
          >
            <Calculator className="h-3.5 w-3.5" />
            Estimate Price
          </Button>
        </div>
      </div>

      {/* Live Rate Calculator Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <p className="eyebrow">Live Rate Calculator</p>
            <DialogTitle className="font-serif text-2xl">Estimate Your Jewellery Price</DialogTitle>
            <DialogDescription>
              Uses today&apos;s live showroom rates updated directly from the store panel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="calc-metal">Metal &amp; Purity</Label>
              <select
                id="calc-metal"
                value={metalKey}
                onChange={(e) => setMetalKey(e.target.value)}
                className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm"
              >
                {metalRates.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label} — {formatINR(r.current_rate)} / g
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="calc-grams">Weight (g)</Label>
                <Input
                  id="calc-grams"
                  type="number"
                  min="0"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-carat">Diamond (ct)</Label>
                <Input
                  id="calc-carat"
                  type="number"
                  min="0"
                  step="0.05"
                  value={diamondCarat}
                  onChange={(e) => setDiamondCarat(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-making">Making (%)</Label>
                <Input
                  id="calc-making"
                  type="number"
                  min="0"
                  step="0.5"
                  value={makingPct}
                  onChange={(e) => setMakingPct(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 border border-gold/30 bg-champagne/30 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Metal value ({g}g)</span>
                <span>{formatINR(metalValue)}</span>
              </div>
              {ct > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Diamond value ({ct} ct @ {formatINR(diamondPerCarat)}/ct)
                  </span>
                  <span>{formatINR(diamondValue)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Est. making ({mk}%)</span>
                <span>{formatINR(makingValue)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-serif text-xl">
                <span>Estimated Total</span>
                <span>{formatINR(estimateTotal)}</span>
              </div>
              <p className="text-[0.65rem] text-muted-foreground">
                Indicative before GST. Final diamond pricing depends on cut, colour, clarity &amp; certification.
              </p>
            </div>

            <div className="flex gap-2">
              <Button asChild variant="gold" className="flex-1">
                <a href={waEstimate} target="_blank" rel="noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Confirm on WhatsApp
                </a>
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
