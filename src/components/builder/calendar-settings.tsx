"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  BuilderCalendar,
  CalendarAvailability,
} from "@/lib/builder/db";

const DAY_LABELS: [string, string][] = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
];

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
];

/** The realtor's showing-calendar settings: days/hours, slot length,
    timezone, and the booking-notification toggle (default on). */
export function CalendarSettings({ initial }: { initial: BuilderCalendar }) {
  const [availability, setAvailability] = useState<CalendarAvailability>(
    initial.availability,
  );
  const [slotMinutes, setSlotMinutes] = useState(initial.slot_minutes);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [notifyEnabled, setNotifyEnabled] = useState(initial.notify_enabled);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function save() {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/builder/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availability, slotMinutes, timezone, notifyEnabled }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "Could not save.");
      setNote("Saved — your booking page now uses these hours.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your showing calendar</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground">
          Every tour you publish books its private showings onto this calendar —
          yours, not a shared one. Buyers only ever see open slots.
        </p>
        <div className="space-y-3">
          {DAY_LABELS.map(([key, label]) => {
            const day = availability[key] ?? null;
            return (
              <div key={key} className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex w-32 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={day !== null}
                    onChange={(e) =>
                      setAvailability({
                        ...availability,
                        [key]: e.target.checked
                          ? (day ?? { start: "09:00", end: "18:00" })
                          : null,
                      })
                    }
                  />
                  {label}
                </label>
                {day ? (
                  <>
                    <Input
                      type="time"
                      className="w-32"
                      value={day.start}
                      onChange={(e) =>
                        setAvailability({
                          ...availability,
                          [key]: { ...day, start: e.target.value },
                        })
                      }
                    />
                    <span className="text-muted-foreground">to</span>
                    <Input
                      type="time"
                      className="w-32"
                      value={day.end}
                      onChange={(e) =>
                        setAvailability({
                          ...availability,
                          [key]: { ...day, end: e.target.value },
                        })
                      }
                    />
                  </>
                ) : (
                  <span className="text-muted-foreground">Day off</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="cal-slot">Slot length</Label>
            <select
              id="cal-slot"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={slotMinutes}
              onChange={(e) => setSlotMinutes(Number(e.target.value))}
            >
              {[15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cal-tz">Timezone</Label>
            <select
              id="cal-tz"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={notifyEnabled}
            onChange={(e) => setNotifyEnabled(e.target.checked)}
          />
          <span>
            Email me the moment a showing is booked, cancelled or rescheduled
            (the buyer always gets their own confirmation either way).
          </span>
        </label>
        {note ? <p className="text-sm">{note}</p> : null}
        <Button className="h-10" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save calendar settings"}
        </Button>
      </CardContent>
    </Card>
  );
}
