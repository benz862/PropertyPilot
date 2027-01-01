"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface OpenDay {
  date: string;
  weekday: string;
  slots: { startsAt: string; endsAt: string; label: string }[];
}

/**
 * The buyer-facing showing picker: open slots from the listing
 * realtor's own calendar, then name/email/phone. On success the
 * booking is saved, the buyer becomes a lead on the listing, and both
 * sides get their notification emails.
 */
export function BookingPicker({
  submissionId,
  agentName,
  agentPhone,
}: {
  submissionId: number;
  agentName: string;
  agentPhone: string;
}) {
  const [days, setDays] = useState<OpenDay[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<string>("");
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [booked, setBooked] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/builder/bookings/slots?submissionId=${submissionId}`);
        const json = (await res.json()) as { ok: boolean; days?: OpenDay[]; error?: string };
        if (cancelled) return;
        if (!json.ok) throw new Error(json.error ?? "Could not load showing times.");
        setDays(json.days ?? []);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load showing times.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [submissionId]);

  async function book() {
    if (!selected) {
      setNote("Pick a showing time first.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/builder/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, startsAt: selected, ...form }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; startsAt?: string };
      if (!json.ok) throw new Error(json.error ?? "The booking failed.");
      setBooked(json.startsAt ?? selected);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "The booking failed.");
    } finally {
      setBusy(false);
    }
  }

  if (booked) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your showing is booked</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            {agentName} has it on their calendar for{" "}
            {new Date(booked).toLocaleString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
            . A confirmation email is on its way to {form.email}.
          </p>
          <p className="text-muted-foreground">
            Need to change it? Call or text {agentPhone}.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Book your private showing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {loadError ? (
          <p className="text-sm">
            {loadError} Please call or text {agentName} at {agentPhone} to book.
          </p>
        ) : days === null ? (
          <p className="text-sm text-muted-foreground">Loading showing times…</p>
        ) : (
          <div className="space-y-4">
            {days.filter((d) => d.slots.length > 0).length === 0 ? (
              <p className="text-sm">
                No open showing times in the next two weeks — call or text {agentName}{" "}
                at {agentPhone} and they will find you a time.
              </p>
            ) : (
              days
                .filter((d) => d.slots.length > 0)
                .map((day) => (
                  <div key={day.date} className="space-y-2">
                    <p className="text-sm font-medium">
                      {new Date(`${day.date}T12:00:00`).toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {day.slots.map((slot) => (
                        <button
                          key={slot.startsAt}
                          type="button"
                          onClick={() => setSelected(slot.startsAt)}
                          className={`h-9 rounded-md border px-3 text-sm ${
                            selected === slot.startsAt
                              ? "bg-primary text-primary-foreground"
                              : "bg-background hover:bg-muted"
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="bk-first">First name</Label>
            <Input
              id="bk-first"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bk-last">Last name</Label>
            <Input
              id="bk-last"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bk-email">Email</Label>
            <Input
              id="bk-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bk-phone">Phone</Label>
            <Input
              id="bk-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>
        {note ? <p className="text-sm">{note}</p> : null}
        <Button className="h-11 w-full" disabled={busy || !selected} onClick={() => void book()}>
          {busy ? "Booking…" : "Book this showing"}
        </Button>
      </CardContent>
    </Card>
  );
}
