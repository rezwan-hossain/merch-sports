// module/profile/components/admin/IdleHoldsBanner.tsx
"use client";

// "N unpaid checkouts have been idle over an hour" + a button that frees their
// slots now. Hidden when there are none. Safe to press: an order that reached
// a payment gateway is only freed after the gateway confirms it wasn't paid
// (see releaseIdleHolds in app/actions/payment-issues.ts).

import { useCallback, useEffect, useState } from "react";
import { Hourglass, Loader2 } from "lucide-react";
import { getIdleHolds, releaseIdleHolds } from "@/app/actions/payment-issues";

export function IdleHoldsBanner({ onReleased }: { onReleased?: () => void }) {
  const [idle, setIdle] = useState<{ orders: number; slots: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; tone: "ok" | "warn" | "error" } | null>(null);

  const load = useCallback(() => getIdleHolds().then(setIdle), []);
  useEffect(() => {
    void load();
  }, [load]);

  const release = async () => {
    if (!idle || busy) return;
    const ok = window.confirm(
      `Release the slots of ${idle.orders} unpaid checkout${idle.orders === 1 ? "" : "s"} idle for over an hour?\n\n` +
        "Each order that reached a payment gateway is checked with the gateway first — paid ones are kept. " +
        "A runner can still pay later; they get their slot back if one is free.",
    );
    if (!ok) return;

    setBusy(true);
    setResult(null);
    const r = await releaseIdleHolds();
    setBusy(false);

    if (r.error) {
      setResult({ text: r.error, tone: "error" });
    } else {
      const parts = [
        `${r.released} slot${r.released === 1 ? "" : "s"} released`,
        r.paid > 0 && `${r.paid} turned out paid (kept — see Payments needing attention)`,
        r.unsure > 0 && `${r.unsure} couldn't be checked with the gateway (the automatic sweep retries them)`,
        r.remaining > 0 && `${r.remaining} more — press again`,
      ].filter(Boolean);
      setResult({ text: parts.join(" · "), tone: r.paid > 0 || r.unsure > 0 ? "warn" : "ok" });
    }
    await load();
    onReleased?.();
  };

  const toneClass = {
    ok: "text-green-700",
    warn: "text-amber-700",
    error: "text-red-700",
  };

  // Nothing idle and nothing to report → no banner.
  if (!idle || (idle.orders === 0 && !result)) return null;

  return (
    <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100">
          <Hourglass className="h-4 w-4 text-amber-700" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          {idle.orders > 0 ? (
            <>
              <p className="text-sm font-bold text-amber-900">
                {idle.orders} unpaid checkout{idle.orders === 1 ? " is" : "s are"} holding{" "}
                {idle.slots} slot{idle.slots === 1 ? "" : "s"}
              </p>
              <p className="text-xs text-amber-800/80">
                No payment activity for over 1 hour. The automatic sweep frees these when their hold
                runs out — or release them now.
              </p>
            </>
          ) : (
            <p className="text-sm font-bold text-amber-900">No idle slot holds left</p>
          )}
        </div>
        {idle.orders > 0 && (
          <button
            type="button"
            onClick={release}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-amber-700 disabled:cursor-wait disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {busy ? "Checking…" : "Release slots"}
          </button>
        )}
      </div>
      {result && <p className={`mt-2 text-xs ${toneClass[result.tone]}`}>{result.text}</p>}
    </div>
  );
}
