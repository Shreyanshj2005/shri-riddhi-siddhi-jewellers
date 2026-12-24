import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Gem,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { submitEnquiry } from "@/lib/catalog.functions";
import { telLink, whatsappLink } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import { DEFAULT_CONTACT, type ContactSettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const PILLARS = [
  {
    icon: Video,
    eyebrow: "Virtual Atelier",
    title: "Private Video Viewing",
    text: "Experience close-up sparkle and diamond clarity over a live WhatsApp video call with our senior gemologist from home.",
    cta: "Book Video Call",
    action: "whatsapp" as const,
  },
  {
    icon: Sparkles,
    eyebrow: "Made For You",
    title: "Bespoke Bridal Couture",
    text: "Customize solitaire carats, Kundan bridal sets, or heirloom family redesigns with transparent weight and rate breakdowns.",
    cta: "Request Consultation",
    action: "enquiry" as const,
  },
  {
    icon: ShieldCheck,
    eyebrow: "Lifetime Assurance",
    title: "Certified Buyback & Exchange",
    text: "Enjoy 100% BIS hallmarked gold exchange value, IGI / GIA certified natural diamonds, and honest daily showroom pricing.",
    cta: "Explore Certified Pieces",
    action: "link" as const,
  },
];

export function AtelierShowcase({
  contact = DEFAULT_CONTACT,
}: {
  contact?: ContactSettings;
}) {
  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    product_name: "Private Showroom / Video Consultation",
    message: "",
  });
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const waUrl = whatsappLink(
    contact.whatsapp,
    `Hello ${SITE_NAME}, I would like to book a private video consultation with your jeweller.`,
  );

  function scrollToEnquiry() {
    document
      .getElementById("enquiry-section")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.phone.trim()) {
      toast.error("Please enter your name and phone number.");
      return;
    }

    setBusy(true);
    try {
      await submitEnquiry({
        data: {
          customer_name: form.customer_name.trim(),
          phone: form.phone.trim(),
          product_name: form.product_name.trim() || undefined,
          message: form.message.trim() || undefined,
        },
      });
      setSubmitted(true);
      toast.success("Enquiry received! Our concierge will call you shortly.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to send enquiry. Please call or WhatsApp us.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Dark editorial Atelier Pillars */}
      <section className="relative overflow-hidden bg-ink py-20 text-ink-foreground lg:py-28">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, oklch(0.75 0.1 82 / 0.28), transparent 45%), radial-gradient(circle at 80% 80%, oklch(0.75 0.1 82 / 0.18), transparent 42%)",
          }}
        />
        <div className="container-luxe relative">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">The Atelier Experience</p>
            <h2 className="gold-rule-center mt-4 font-serif text-3xl sm:text-4xl lg:text-5xl">
              Crafted Around Your Story
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-ink-muted sm:text-[0.95rem]">
              From choosing your first solitaire to curating a bridal trousseau, every visit to{" "}
              <span className="text-gold-soft">{SITE_NAME}</span> is personal, unhurried, and transparent.
            </p>
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group flex flex-col border border-white/10 bg-white/[0.03] p-8 backdrop-blur-sm transition duration-500 hover:border-gold/45 hover:bg-white/[0.05]"
                >
                  <div className="flex h-12 w-12 items-center justify-center border border-gold/35 bg-gold/10 text-gold">
                    <Icon className="h-5 w-5" strokeWidth={1.4} />
                  </div>
                  <p className="mt-6 text-[0.62rem] font-medium uppercase tracking-[0.28em] text-gold">
                    {item.eyebrow}
                  </p>
                  <h3 className="mt-2 font-serif text-2xl text-ink-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
                    {item.text}
                  </p>

                  <div className="mt-7 pt-2">
                    {item.action === "whatsapp" ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.24em] text-gold-soft transition hover:text-gold"
                      >
                        {item.cta}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </a>
                    ) : item.action === "enquiry" ? (
                      <button
                        type="button"
                        onClick={scrollToEnquiry}
                        className="inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.24em] text-gold-soft transition hover:text-gold"
                      >
                        {item.cta}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </button>
                    ) : (
                      <Link
                        to="/diamond-jewellery"
                        className="inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.24em] text-gold-soft transition hover:text-gold"
                      >
                        {item.cta}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Inline Bespoke Enquiry & Private Viewing Form */}
      <section
        id="enquiry-section"
        className="border-y border-gold/25 bg-gradient-to-br from-champagne/35 via-background to-champagne/25 py-20 lg:py-28"
      >
        <div className="container-luxe">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Info */}
            <div className="lg:col-span-5">
              <p className="eyebrow">Direct Showroom Enquiry</p>
              <h2 className="gold-rule mt-4 font-serif text-3xl leading-[1.08] sm:text-4xl lg:text-5xl">
                Speak With Our Jewellery Specialist
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">
                Looking for a specific diamond carat, custom bridal necklace, ring size, or today&apos;s best showroom offer? Send your enquiry and our team will respond promptly.
              </p>

              <div className="mt-8 space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <CalendarClock className="h-4 w-4 text-gold" />
                  <span className="text-muted-foreground">{contact.hours}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Gem className="h-4 w-4 text-gold" />
                  <span className="text-muted-foreground">
                    100% Certified Diamonds &amp; BIS Hallmarked Gold
                  </span>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild variant="luxe" size="lg">
                  <a href={telLink(contact.phone)}>
                    <Phone className="mr-2 h-4 w-4" />
                    Call {contact.phone}
                  </a>
                </Button>
                <Button asChild variant="outline-luxe" size="lg">
                  <a href={waUrl} target="_blank" rel="noreferrer">
                    <MessageCircle className="mr-2 h-4 w-4" />
                    WhatsApp Us
                  </a>
                </Button>
              </div>
            </div>

            {/* Right Form Card */}
            <div className="lg:col-span-7">
              <div className="border border-gold/30 bg-card p-7 shadow-[var(--shadow-card)] sm:p-10">
                {submitted ? (
                  <div className="py-10 text-center">
                    <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" strokeWidth={1.5} />
                    <h3 className="mt-4 font-serif text-3xl">Thank You For Reaching Out</h3>
                    <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
                      Your enquiry has been saved and shared with our showroom concierge. We will contact you shortly.
                    </p>
                    <Button
                      variant="outline-luxe"
                      className="mt-7"
                      onClick={() => {
                        setSubmitted(false);
                        setForm({
                          customer_name: "",
                          phone: "",
                          product_name: "Private Showroom / Video Consultation",
                          message: "",
                        });
                      }}
                    >
                      Send Another Enquiry
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-[0.68rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                          Full Name *
                        </label>
                        <Input
                          required
                          placeholder="Your name"
                          value={form.customer_name}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, customer_name: e.target.value }))
                          }
                          className="h-12 rounded-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[0.68rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                          Phone / WhatsApp *
                        </label>
                        <Input
                          required
                          type="tel"
                          placeholder="10-digit mobile number"
                          value={form.phone}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, phone: e.target.value }))
                          }
                          className="h-12 rounded-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[0.68rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                        Interest / Enquiry Type
                      </label>
                      <select
                        value={form.product_name}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, product_name: e.target.value }))
                        }
                        className="h-12 w-full rounded-none border border-input bg-background px-3 text-sm"
                      >
                        <option value="Private Showroom / Video Consultation">
                          Private Showroom / Video Consultation
                        </option>
                        <option value="Diamond & Solitaire Jewellery">
                          Diamond &amp; Solitaire Jewellery
                        </option>
                        <option value="Bridal & Wedding Sets">
                          Bridal &amp; Wedding Sets
                        </option>
                        <option value="22K Gold Jewellery & Coins">
                          22K Gold Jewellery &amp; Coins
                        </option>
                        <option value="Certified Gemstones (Ruby / Emerald / Sapphire)">
                          Certified Gemstones (Ruby / Emerald / Sapphire)
                        </option>
                        <option value="Custom Order / Exchange Quote">
                          Custom Order / Exchange Quote
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[0.68rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                        Your Requirements
                      </label>
                      <Textarea
                        placeholder="Tell us what you're looking for (budget, style, occasion, preferred call time)..."
                        value={form.message}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, message: e.target.value }))
                        }
                        className="min-h-28 rounded-none"
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="gold"
                      size="xl"
                      className="w-full"
                      disabled={busy}
                    >
                      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {busy ? "Sending Enquiry..." : "Request Callback & Enquiry"}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
