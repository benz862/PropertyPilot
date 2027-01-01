"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { FollowupTiming } from "@/lib/builder/db";

const TIMING_LABELS: Record<FollowupTiming, string> = {
  immediate: "Right away",
  same_evening: "Same evening (7 PM)",
  next_morning: "Next morning (9 AM)",
};

/** The listing's follow-up on/off + send-timing controls. */
export function FollowupControls({
  submissionId,
  initialEnabled,
  initialTiming,
  generationConfigured,
}: {
  submissionId: number;
  initialEnabled: boolean;
  initialTiming: FollowupTiming;
  generationConfigured: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [timing, setTiming] = useState<FollowupTiming>(initialTiming);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function save(nextEnabled: boolean, nextTiming: FollowupTiming) {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch(
        `/api/builder/submissions/${submissionId}/followup-settings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: nextEnabled, sendTiming: nextTiming }),
        },
      );
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "Could not save.");
      setEnabled(nextEnabled);
      setTiming(nextTiming);
      setNote("Saved.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Follow-up video settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={enabled}
            disabled={busy}
            onChange={(e) => void save(e.target.checked, timing)}
          />
          Send a personal follow-up video to each open-house guest
        </label>
        <div className="grid gap-2">
          <Label htmlFor="followup-timing">When it goes out</Label>
          <select
            id="followup-timing"
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={timing}
            disabled={busy || !enabled}
            onChange={(e) => void save(enabled, e.target.value as FollowupTiming)}
          >
            {(Object.keys(TIMING_LABELS) as FollowupTiming[]).map((t) => (
              <option key={t} value={t}>
                {TIMING_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        {!generationConfigured ? (
          <p className="text-sm text-muted-foreground">
            Video generation is not switched on yet. Guest sign-ins still create
            follow-up jobs, and they wait in “not configured” — nothing is
            generated and nothing is sent until generation is switched on.
          </p>
        ) : null}
        {note ? <p className="text-sm">{note}</p> : null}
        <Button variant="outline" className="h-10" disabled={busy} onClick={() => void save(enabled, timing)}>
          Save settings
        </Button>
      </CardContent>
    </Card>
  );
}
