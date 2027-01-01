"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

export interface TourCardData {
  id: number;
  status: "submitted" | "in_production" | "delivered";
  listingStatus: "active" | "sold";
  tourUrl: string;
  guestbookUrl: string;
}

export function TourCardActions({ tour }: { tour: TourCardData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  async function manage(op: "sold" | "active" | "delete") {
    if (op === "delete" && !window.confirm("Delete this tour? This can't be undone.")) return;
    setBusy(true);
    setNote("");
    const res = await fetch(`/api/builder/submissions/${tour.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    setBusy(false);
    if (json.ok) {
      router.refresh();
    } else {
      setNote(json.error ?? "That didn't work.");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(tour.tourUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNote(tour.tourUrl);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {tour.status === "submitted" ? (
          <Button asChild className="h-11 flex-1">
            <Link href={`/builder/tours/${tour.id}/edit`}>Edit facts & text</Link>
          </Button>
        ) : null}
        {tour.status === "delivered" ? (
          <>
            <Button asChild className="h-11 flex-1">
              <a href={tour.tourUrl} target="_blank" rel="noreferrer">Watch</a>
            </Button>
            <Button variant="outline" className="h-11 flex-1" onClick={copyLink}>
              {copied ? "Copied!" : "Copy tour link"}
            </Button>
            <Button asChild variant="outline" className="h-11 flex-1">
              <Link href={`/builder/tours/${tour.id}/signage`}>Download signage</Link>
            </Button>
            <Button asChild variant="outline" className="h-11 flex-1">
              <a href={tour.guestbookUrl} target="_blank" rel="noreferrer">Guestbook link</a>
            </Button>
          </>
        ) : null}
        {tour.status === "in_production" ? (
          <p className="w-full text-sm text-muted-foreground">
            In production — your videos are being made. Facts are locked while it is in production.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {tour.listingStatus === "active" ? (
          <Button variant="secondary" className="h-10" disabled={busy} onClick={() => manage("sold")}>
            Mark sold
          </Button>
        ) : (
          <Button variant="secondary" className="h-10" disabled={busy} onClick={() => manage("active")}>
            Back to active
          </Button>
        )}
        <Button variant="ghost" className="h-10 text-destructive" disabled={busy} onClick={() => manage("delete")}>
          Delete
        </Button>
      </div>
      {note ? <p className="text-sm text-destructive">{note}</p> : null}
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await fetch("/api/builder/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/builder/login");
    router.refresh();
  }
  return (
    <Button variant="ghost" className="h-10" onClick={signOut}>
      Sign out
    </Button>
  );
}
