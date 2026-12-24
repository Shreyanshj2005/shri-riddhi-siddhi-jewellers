import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Calculator,
  Check,
  Loader2,
  RefreshCw,
  Save,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { adminRatesQuery, adminSaveRate } from "@/lib/admin.functions";
import { PageHeader } from "@/components/admin/AdminShell";
import { Card, Spinner } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatDate, formatINR } from "@/lib/format";
import type { Rate } from "@/lib/types";

export const Route = createFileRoute("/_adminapp/admin/rates")({
  head: () => ({
    meta: [
      { title: "Live Gold & Diamond Rates — SRSJ Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminRatesPage,
});

type DraftRate = {
  value: string;
  notes: string;
};

function AdminRatesPage() {
  const qc = useQueryClient();
  const { data: rates = [], isLoading, error, refetch } = useQuery(adminRatesQuery);

  const [drafts, setDrafts] = useState<Record<string, DraftRate>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  // Price impact preview inputs
  const [simMetal, setSimMetal] = useState("gold_22k");
  const [simGrams, setSimGrams] = useState("10");
  const [simCarat, setSimCarat] = useState("0");
  const [simMaking, setSimMaking] = useState("5000");

  useEffect(() => {
    const next: Record<string, DraftRate> = {};
    for (const r of rates) {
      next[r.key] = {
        value: r.current_rate != null ? String(r.current_rate) : "",
        notes: r.notes ?? "",
      };
    }
    setDrafts(next);
  }, [rates]);

  function isDirty(r: Rate): boolean {
    const d = drafts[r.key];
    if (!d) return false;
    const origVal = r.current_rate != null ? String(r.current_rate) : "";
    const origNotes = r.notes ?? "";
    return d.value.trim() !== origVal || d.notes !== origNotes;
  }

  function nudge(r: Rate, delta: number) {
    setDrafts((prev) => {
      const current = Number(prev[r.key]?.value ?? r.current_rate ?? 0) || 0;
      const next = Math.max(0, Math.round((current + delta) * 100) / 100);
      return {
        ...prev,
        [r.key]: {
          value: String(next),
          notes: prev[r.key]?.notes ?? r.notes ?? "",
        },
      };
    });
  }

  async function invalidateAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["admin", "rates"] }),
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      qc.invalidateQueries({ queryKey: ["rates"] }),
      qc.invalidateQueries({ queryKey: ["home"] }),
      qc.invalidateQueries({ queryKey: ["catalog"] }),
    ]);
  }

  async function saveOne(r: Rate) {
    const d = drafts[r.key];
    if (!d) return;
    const numeric = d.value.trim() === "" ? null : Number(d.value);
    if (numeric !== null && (!Number.isFinite(numeric) || numeric < 0)) {
      toast.error(`Please enter a valid rate for ${r.label}`);
      return;
    }

    setSavingKey(r.key);
    try {
      await adminSaveRate({
        data: {
          key: r.key,
          current_rate: numeric,
          notes: d.notes.trim() || null,
        },
      });
      await invalidateAll();
      toast.success(`${r.label} updated to ${numeric != null ? formatINR(numeric) : "not set"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save rate");
    } finally {
      setSavingKey(null);
    }
  }

  async function saveAllDirty() {
    const dirty = rates.filter(isDirty);
    if (dirty.length === 0) {
      toast.info("No rate changes to save.");
      return;
    }

    setSavingAll(true);
    try {
      for (const r of dirty) {
        const d = drafts[r.key]!;
        const numeric = d.value.trim() === "" ? null : Number(d.value);
        if (numeric !== null && (!Number.isFinite(numeric) || numeric < 0)) {
          throw new Error(`Invalid rate for ${r.label}`);
        }
        await adminSaveRate({
          data: {
            key: r.key,
            current_rate: numeric,
            notes: d.notes.trim() || null,
          },
        });
      }
      await invalidateAll();
      toast.success(`Saved ${dirty.length} updated rate${dirty.length === 1 ? "" : "s"} — live site updated!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save rates");
    } finally {
      setSavingAll(false);
    }
  }

  const dirtyCount = rates.filter(isDirty).length;

  // Impact simulator values (uses live unsaved draft so admin can preview before saving!)
  const simMetalRate = Number(drafts[simMetal]?.value ?? 0) || 0;
  const simDiamondRate = Number(drafts["diamond_per_carat"]?.value ?? 0) || 0;
  const simTotal = Math.round(
    simMetalRate * (Number(simGrams) || 0) +
      simDiamondRate * (Number(simCarat) || 0) +
      (Number(simMaking) || 0),
  );

  if (isLoading) return <Spinner />;

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
        Unable to load rates: {error instanceof Error ? error.message : "Unknown error"}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gold, Silver & Diamond Rates"
        description="Update daily rates here — changes instantly reflect in the hero live desk, homepage rate bar, price estimator, and automatic product pricing."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={dirtyCount === 0 || savingAll}
              onClick={saveAllDirty}
            >
              {savingAll ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save All{dirtyCount > 0 ? ` (${dirtyCount})` : ""}
            </Button>
          </div>
        }
      />

      {/* Live Preview Strip */}
      <div className="rounded-lg border border-gold/30 bg-ink p-4 text-ink-foreground">
        <p className="mb-2 text-[0.62rem] font-medium uppercase tracking-[0.28em] text-gold">
          Live Storefront Preview
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {rates
            .filter((r) => r.key.startsWith("gold") || r.key === "silver")
            .map((r) => {
              const previewVal =
                drafts[r.key]?.value?.trim() !== ""
                  ? Number(drafts[r.key]?.value)
                  : r.current_rate;
              return (
                <span key={r.key} className="inline-flex items-baseline gap-1.5">
                  <span className="text-ink-foreground/65">{r.label}:</span>
                  <span className="font-serif text-lg text-gold-soft">
                    {previewVal != null && Number.isFinite(previewVal)
                      ? formatINR(previewVal)
                      : "—"}
                  </span>
                  <span className="text-[0.65rem] text-ink-foreground/50">/g</span>
                </span>
              );
            })}
        </div>
      </div>

      {/* Rate Editor Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rates.map((r) => {
          const d = drafts[r.key] ?? { value: "", notes: "" };
          const dirty = isDirty(r);
          const diff =
            r.current_rate != null && r.previous_rate != null
              ? r.current_rate - r.previous_rate
              : 0;
          const isDiamond = r.key.startsWith("diamond");
          const stepSet = r.key === "silver" ? [-5, -1, 1, 5, 10] : isDiamond ? [-1000, -500, 500, 1000] : [-100, -50, 50, 100];

          return (
            <Card key={r.key} className={dirty ? "ring-1 ring-gold" : ""}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg">{r.label}</p>
                  <p className="text-xs text-muted-foreground">{r.unit}</p>
                </div>
                {diff !== 0 && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[0.68rem] font-medium ${
                      diff > 0
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {diff > 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {diff > 0 ? "+" : ""}
                    {formatINR(diff)}
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`rate-${r.key}`}>Current Rate (₹)</Label>
                  <Input
                    id={`rate-${r.key}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={d.value}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [r.key]: { ...d, value: e.target.value },
                      }))
                    }
                    className="font-medium text-base"
                  />
                </div>

                {/* Quick Adjustment Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {stepSet.map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => nudge(r, step)}
                      className="rounded border border-border bg-muted/40 px-2 py-1 text-[0.68rem] font-medium transition hover:border-gold hover:bg-accent"
                    >
                      {step > 0 ? `+₹${step}` : `-₹${Math.abs(step)}`}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`notes-${r.key}`} className="text-xs text-muted-foreground">
                    Notes (optional)
                  </Label>
                  <Textarea
                    id={`notes-${r.key}`}
                    rows={2}
                    value={d.notes}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [r.key]: { ...d, notes: e.target.value },
                      }))
                    }
                    placeholder="Add showroom pricing note..."
                    className="text-xs"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-[0.7rem] text-muted-foreground">
                  <div>
                    <span>Previous: {r.previous_rate != null ? formatINR(r.previous_rate) : "—"}</span>
                    <div className="mt-0.5">Updated: {formatDate(r.updated_at)}</div>
                  </div>
                  <Button
                    size="sm"
                    disabled={!dirty || savingKey === r.key}
                    onClick={() => saveOne(r)}
                  >
                    {savingKey === r.key ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : dirty ? (
                      <Save className="mr-1 h-3.5 w-3.5" />
                    ) : (
                      <Check className="mr-1 h-3.5 w-3.5" />
                    )}
                    {dirty ? "Save" : "Saved"}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Impact Preview Calculator */}
      <Card>
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-gold" />
          <h2 className="font-display text-lg">Live Price Impact Preview</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Preview how your drafted rates affect automatic-priced jewellery before clicking Save.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="sim-metal">Metal</Label>
            <select
              id="sim-metal"
              value={simMetal}
              onChange={(e) => setSimMetal(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {rates
                .filter((r) => r.key.startsWith("gold") || r.key === "silver")
                .map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sim-grams">Weight (g)</Label>
            <Input
              id="sim-grams"
              type="number"
              min="0"
              step="0.1"
              value={simGrams}
              onChange={(e) => setSimGrams(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sim-carat">Diamond (ct)</Label>
            <Input
              id="sim-carat"
              type="number"
              min="0"
              step="0.05"
              value={simCarat}
              onChange={(e) => setSimCarat(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sim-making">Making Charges (₹)</Label>
            <Input
              id="sim-making"
              type="number"
              min="0"
              value={simMaking}
              onChange={(e) => setSimMaking(e.target.value)}
            />
          </div>
          <div className="flex flex-col justify-center rounded-md border border-gold/30 bg-champagne/30 px-4 py-2">
            <span className="text-[0.65rem] uppercase tracking-wider text-muted-foreground">
              Calculated Price
            </span>
            <span className="font-serif text-2xl text-foreground">{formatINR(simTotal)}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
