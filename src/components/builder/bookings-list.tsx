"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface BookingRow {
  id: number;
  submissionId: number;
  address: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  startsAt: string;
  whenLabel: string;
  source: string;
  isSample: boolean;
  leadId: number | null;
  notifyRealtor: string;
  notifyBuyer: string;
}

interface OpenDay {
  date: string;
  slots: { startsAt: string; label: string }[];
}

/** The realtor's upcoming showings, with cancel / reschedule. */
export function BookingsList({ initial }: { initial: BookingRow[] }) {
  const [rows, setRows] = useState(initial);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [rescheduling, setRescheduling] = useState<number | null>(null);
  const [slotOptions, setSlotOptions] = useState<OpenDay[]>([]);
  const [newSlot, setNewSlot] = useState("");

  async function act(id: number, body: Record<string, unknown>) {
    setBusyId(id);
    setNote("");
    try {
      const res = await fetch(`/api/builder/bookings/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "That didn't work.");
      return true;
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That didn't work.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(row: BookingRow) {
    if (await act(row.id, { action: "cancel" })) {
      setRows(rows.filter((r) => r.id !== row.id));
      setNote(`Cancelled — ${row.buyerName} and you have both been emailed.`);
    }
  }

  async function openReschedule(row: BookingRow) {
    setRescheduling(row.id);
    setNewSlot("");
    setSlotOptions([]);
    try {
      const res = await fetch(`/api/builder/bookings/slots?submissionId=${row.submissionId}`);
      const json = (await res.json()) as { ok: boolean; days?: OpenDay[] };
      if (json.ok) setSlotOptions((json.days ?? []).filter((d) => d.slots.length > 0));
    } catch {
      setNote("Could not load open times.");
    }
  }

  async function confirmReschedule(row: BookingRow) {
    if (!newSlot) {
      setNote("Pick the new time first.");
      return;
    }
    if (await act(row.id, { action: "reschedule", startsAt: newSlot })) {
      setRows(
        rows.map((r) =>
          r.id === row.id
            ? {
                ...r,
                startsAt: newSlot,
                whenLabel: new Date(newSlot).toLocaleString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                }),
              }
            : r,
        ),
      );
      setRescheduling(null);
      setNote(`Moved — ${row.buyerName} and you have both been emailed.`);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming showings ({rows.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {note ? <p className="text-sm">{note}</p> : null}
        {rows.map((row) => (
          <div key={row.id} className="rounded-lg border p-3 text-sm">
            <p className="font-semibold">
              {row.whenLabel}
              {row.isSample ? " · SAMPLE" : ""}
            </p>
            <p className="text-muted-foreground">
              {row.address} · {row.buyerName} · {row.buyerEmail} · {row.buyerPhone}
              {" · "}via {row.source === "carol" ? "Carol (phone)" : "tour page"}
              {row.leadId ? (
                <>
                  {" · "}
                  <a href="/builder/leads" className="text-primary underline">
                    buyer lead #{row.leadId}
                  </a>
                </>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">
              Notifications: you — {row.notifyRealtor || "not sent"} · buyer —{" "}
              {row.notifyBuyer || "not sent"}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="outline"
                className="h-9"
                disabled={busyId === row.id}
                onClick={() => void openReschedule(row)}
              >
                Reschedule
              </Button>
              <Button
                variant="outline"
                className="h-9"
                disabled={busyId === row.id}
                onClick={() => void cancel(row)}
              >
                Cancel showing
              </Button>
            </div>
            {rescheduling === row.id ? (
              <div className="flex flex-wrap items-center gap-2 pt-3">
                <select
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                >
                  <option value="">Pick the new time…</option>
                  {slotOptions.map((day) => (
                    <optgroup
                      key={day.date}
                      label={new Date(`${day.date}T12:00:00`).toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    >
                      {day.slots.map((slot) => (
                        <option key={slot.startsAt} value={slot.startsAt}>
                          {slot.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <Button
                  className="h-10"
                  disabled={busyId === row.id}
                  onClick={() => void confirmReschedule(row)}
                >
                  Confirm new time
                </Button>
              </div>
            ) : null}
          </div>
        ))}
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No showings booked yet. When a buyer books from one of your tour
            pages, it lands here — and in your inbox the same moment.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
