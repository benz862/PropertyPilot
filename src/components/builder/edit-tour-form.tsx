"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface EditInitial {
  listing: {
    address: string; city: string; state: string; zip: string;
    price: number | null; beds: number | null; baths: number | null;
    sqft: number | null; propertyType: string; yearBuilt: number | null;
    headline: string; description: string; lotSize: string; hoaFees: string;
    parking: string; pool: string; keyFeatures: string;
  };
  mls: { pastedText: string; extractedJson: string; approved: boolean };
  welcomeScript: string;
  rooms: { name: string; facts: string; script: string }[];
  intro: { headline: string; subline: string };
  outro: { headline: string; contactLine: string };
  cta: {
    choice: string; customText: string; placement: string;
    phone: string; email: string; link: string; spokenLine: string;
  };
  knowledgeSource: string;
  promptSummary: string;
}

const inputClass = "h-12";

export function EditTourForm({ id, initial }: { id: number; initial: EditInitial }) {
  const [form, setForm] = useState<EditInitial>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ revision: number; ghlStatus: string } | null>(null);

  function setListing(key: string, value: string) {
    setForm((f) => ({
      ...f,
      listing: {
        ...f.listing,
        [key]:
          key === "price" || key === "sqft" || key === "yearBuilt"
            ? value === "" ? null : Number(value)
            : key === "beds" || key === "baths"
              ? value === "" ? null : Number(value)
              : value,
      },
    }));
  }
  function setRoom(i: number, key: "name" | "facts" | "script", value: string) {
    setForm((f) => ({
      ...f,
      rooms: f.rooms.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)),
    }));
  }

  async function save() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/builder/submissions/${id}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ edits: form }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string; revision?: number; ghlStatus?: string };
    setBusy(false);
    if (json.ok) {
      setSaved({ revision: json.revision ?? 0, ghlStatus: json.ghlStatus ?? "" });
    } else {
      setError(json.error ?? "That edit didn't save.");
    }
  }

  if (saved) {
    return (
      <Card>
        <CardContent className="space-y-4 pt-6">
          <p className="font-medium">Tour updated — revision {saved.revision}.</p>
          <p className="text-sm text-muted-foreground">
            The same submission was updated in place and the revised order was re-sent to GoHighLevel
            {saved.ghlStatus === "sent" ? " (accepted)." : saved.ghlStatus === "not_configured" ? " (webhook not configured on the server yet — the update is saved)." : "."}
          </p>
          <Button asChild className="h-12 w-full">
            <Link href="/builder/dashboard">Back to My Tours</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const L = form.listing;
  return (
    <div className="space-y-4 pb-8">
      <Card><CardContent className="space-y-4 pt-6">
        <h3 className="font-semibold">Listing facts</h3>
        <div className="space-y-2"><Label>Street address</Label>
          <Input className={inputClass} value={L.address} onChange={(e) => setListing("address", e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>City</Label>
            <Input className={inputClass} value={L.city} onChange={(e) => setListing("city", e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>State</Label>
              <Input className={inputClass} value={L.state} onChange={(e) => setListing("state", e.target.value)} /></div>
            <div className="space-y-2"><Label>ZIP</Label>
              <Input className={inputClass} value={L.zip} onChange={(e) => setListing("zip", e.target.value)} /></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>Price ($)</Label>
            <Input className={inputClass} type="number" value={L.price ?? ""} onChange={(e) => setListing("price", e.target.value)} /></div>
          <div className="space-y-2"><Label>Property type</Label>
            <Input className={inputClass} value={L.propertyType} onChange={(e) => setListing("propertyType", e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <div className="space-y-2"><Label>Beds</Label>
            <Input className={inputClass} type="number" value={L.beds ?? ""} onChange={(e) => setListing("beds", e.target.value)} /></div>
          <div className="space-y-2"><Label>Baths</Label>
            <Input className={inputClass} type="number" step="0.5" value={L.baths ?? ""} onChange={(e) => setListing("baths", e.target.value)} /></div>
          <div className="space-y-2"><Label>Sq ft</Label>
            <Input className={inputClass} type="number" value={L.sqft ?? ""} onChange={(e) => setListing("sqft", e.target.value)} /></div>
          <div className="space-y-2"><Label>Year built</Label>
            <Input className={inputClass} type="number" value={L.yearBuilt ?? ""} onChange={(e) => setListing("yearBuilt", e.target.value)} /></div>
        </div>
        <div className="space-y-2"><Label>Headline</Label>
          <Input className={inputClass} value={L.headline} onChange={(e) => setListing("headline", e.target.value)} /></div>
        <div className="space-y-2"><Label>Description</Label>
          <Textarea rows={5} value={L.description} onChange={(e) => setListing("description", e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>Lot size</Label>
            <Input className={inputClass} value={L.lotSize} onChange={(e) => setListing("lotSize", e.target.value)} /></div>
          <div className="space-y-2"><Label>HOA fees</Label>
            <Input className={inputClass} value={L.hoaFees} onChange={(e) => setListing("hoaFees", e.target.value)} /></div>
          <div className="space-y-2"><Label>Parking</Label>
            <Input className={inputClass} value={L.parking} onChange={(e) => setListing("parking", e.target.value)} /></div>
          <div className="space-y-2"><Label>Pool</Label>
            <Input className={inputClass} value={L.pool} onChange={(e) => setListing("pool", e.target.value)} /></div>
        </div>
        <div className="space-y-2"><Label>Key features</Label>
          <Textarea rows={3} value={L.keyFeatures} onChange={(e) => setListing("keyFeatures", e.target.value)} /></div>
      </CardContent></Card>

      <Card><CardContent className="space-y-4 pt-6">
        <h3 className="font-semibold">Scripts & text</h3>
        <div className="space-y-2"><Label>Welcome script</Label>
          <Textarea rows={4} value={form.welcomeScript} onChange={(e) => setForm((f) => ({ ...f, welcomeScript: e.target.value }))} /></div>
        {form.rooms.map((room, i) => (
          <div key={i} className="space-y-3 rounded-lg border p-4">
            <div className="space-y-2"><Label>Room name</Label>
              <Input className={inputClass} value={room.name} onChange={(e) => setRoom(i, "name", e.target.value)} /></div>
            <div className="space-y-2"><Label>Facts</Label>
              <Textarea rows={2} value={room.facts} onChange={(e) => setRoom(i, "facts", e.target.value)} /></div>
            <div className="space-y-2"><Label>Script</Label>
              <Textarea rows={3} value={room.script} onChange={(e) => setRoom(i, "script", e.target.value)} /></div>
          </div>
        ))}
        <div className="space-y-2"><Label>MLS text</Label>
          <Textarea rows={6} value={form.mls.pastedText} onChange={(e) => setForm((f) => ({ ...f, mls: { ...f.mls, pastedText: e.target.value } }))} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>Intro headline</Label>
            <Input className={inputClass} value={form.intro.headline} onChange={(e) => setForm((f) => ({ ...f, intro: { ...f.intro, headline: e.target.value } }))} /></div>
          <div className="space-y-2"><Label>Intro subline</Label>
            <Input className={inputClass} value={form.intro.subline} onChange={(e) => setForm((f) => ({ ...f, intro: { ...f.intro, subline: e.target.value } }))} /></div>
          <div className="space-y-2"><Label>Outro headline</Label>
            <Input className={inputClass} value={form.outro.headline} onChange={(e) => setForm((f) => ({ ...f, outro: { ...f.outro, headline: e.target.value } }))} /></div>
          <div className="space-y-2"><Label>Outro contact line</Label>
            <Input className={inputClass} value={form.outro.contactLine} onChange={(e) => setForm((f) => ({ ...f, outro: { ...f.outro, contactLine: e.target.value } }))} /></div>
        </div>
        <div className="space-y-2"><Label>Spoken CTA line</Label>
          <Input className={inputClass} value={form.cta.spokenLine} onChange={(e) => setForm((f) => ({ ...f, cta: { ...f.cta, spokenLine: e.target.value } }))} /></div>
        <div className="space-y-2"><Label>Voice AI knowledge (facts Carol can use)</Label>
          <Textarea rows={4} value={form.knowledgeSource} onChange={(e) => setForm((f) => ({ ...f, knowledgeSource: e.target.value }))} /></div>
        <p className="text-sm text-muted-foreground">Photos, host, voice and pack stay exactly as submitted — those are production choices and don't change here.</p>
      </CardContent></Card>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button className="h-12 w-full" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}
