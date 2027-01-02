"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CTA_CHOICES,
  HOSTS,
  LOGO_PLACEMENTS,
  OUTFIT_PRESETS,
  STANDARD_LOGO_PLACEMENTS,
  VOICES,
  VOICE_AI_PRICE_DOLLARS,
  matchedVoiceForHost,
  voiceById,
  WHITE_LABEL_PRICE_DOLLARS,
} from "@/lib/builder/config";
import {
  extractMlsFacts,
  mlsFactsSummary,
  type MlsFacts,
} from "@/lib/builder/mls";

const STEPS = [
  "Listing",
  "MLS text",
  "Videos",
  "Host & voice",
  "Outfit & logo",
  "Performance",
  "Voice AI & output",
  "Cards & CTA",
  "Review & submit",
];

/** One plain line per step: what this screen decides. Shown in the
    sticky step header so the agent always knows what they're doing. */
const STEP_INTROS = [
  "The home itself — address, price and the facts buyers ask about.",
  "Optional: paste or upload the MLS sheet and its facts are pulled out for you.",
  "The welcome video and up to four room videos — photos and scripts.",
  "Who presents the tour, what they sound like, and the name they use.",
  "The outfit, and the logo that appears on the host and the cards.",
  "How the host comes across — mood, gestures and realism.",
  "Whether Carol answers buyer questions about this home, and the video format.",
  "The opening and closing cards, and what viewers are asked to do next.",
  "Check everything over — then send the tour to production.",
];

interface RoomState {
  name: string;
  facts: string;
  script: string;
  seconds: number;
  photo: File | null;
  directionNotes: string;
}

function estimateSeconds(script: string): number {
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(5, Math.round(words / 2.5));
}

const selectClass =
  "h-12 w-full rounded-lg border border-input bg-background px-3 text-sm";
const inputClass = "h-12";

export function TourForm(props: {
  agentName: string;
  agentPhone: string;
  packLabel: string;
  subdomain: string;
}) {
  const [step, setStep] = useState(0);
  /** The furthest step reached — step pills can revisit anything up
      to here; Continue is how you earn the next one. */
  const [furthest, setFurthest] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ id: number; ghlStatus: string; ghlDetail: string } | null>(null);

  const [listing, setListing] = useState({
    address: "", city: "", state: "", zip: "", price: "", beds: "", baths: "",
    sqft: "", propertyType: "Single Family Residence", yearBuilt: "",
    headline: "", description: "", lotSize: "", hoaFees: "", parking: "", pool: "", keyFeatures: "",
  });
  const [mlsText, setMlsText] = useState("");
  const [mlsApproved, setMlsApproved] = useState(false);
  const [mlsFacts, setMlsFacts] = useState<MlsFacts | null>(null);
  const [mlsExtractedJson, setMlsExtractedJson] = useState("");
  const [mlsBusy, setMlsBusy] = useState(false);
  const [mlsNote, setMlsNote] = useState("");
  const [mlsApplied, setMlsApplied] = useState(false);
  const [welcomeScript, setWelcomeScript] = useState("");
  const [welcomePhoto, setWelcomePhoto] = useState<File | null>(null);
  /** Thumbnail of the welcome photo for the sticky listing summary. */
  const [welcomePreview, setWelcomePreview] = useState("");
  useEffect(() => {
    if (!welcomePhoto) {
      setWelcomePreview("");
      return;
    }
    const url = URL.createObjectURL(welcomePhoto);
    setWelcomePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [welcomePhoto]);

  function goToStep(next: number) {
    setStep(next);
    setFurthest((f) => Math.max(f, next));
  }
  const [rooms, setRooms] = useState<RoomState[]>([]);
  const [host, setHost] = useState({
    avatarKind: "preset", avatarId: "maya", voiceKind: "preset", voiceId: "warm-female",
    rightsConfirmed: false, displayName: "Maya",
  });
  const [customAvatar, setCustomAvatar] = useState<File | null>(null);
  const [customVoice, setCustomVoice] = useState<File | null>(null);
  const [wardrobe, setWardrobe] = useState({ presetId: "as-pictured", top: "", bottom: "", notes: "" });
  const [whiteLabel, setWhiteLabel] = useState(false);
  const [logoPlacement, setLogoPlacement] = useState("chest-left");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [usePpLogo, setUsePpLogo] = useState(true);
  const [performance, setPerformance] = useState({ emotion: "warm", gestures: "natural", realism: "high" });
  const [voiceAi, setVoiceAi] = useState(false);
  const [knowledgeSource, setKnowledgeSource] = useState("");
  const [intro, setIntro] = useState({ headline: "", subline: "" });
  const [outro, setOutro] = useState({ headline: "Book your private showing", contactLine: "" });
  const [cta, setCta] = useState({
    choice: "book-showing", customText: "", placement: "both",
    phone: props.agentPhone, email: "", link: "", spokenLine: "Tap the link to book your private showing.",
  });
  const [agentPhone, setAgentPhone] = useState(props.agentPhone);

  const welcomeSeconds = useMemo(() => estimateSeconds(welcomeScript), [welcomeScript]);

  function updateListing(key: string, value: string) {
    setListing((l) => ({ ...l, [key]: value }));
  }

  /* MLS facts: paste-in and PDF upload run through the SAME
     extraction (lib/builder/mls). Extracted facts wait in a review
     list — prefilled is not saved; only the agent's confirm applies
     them to the listing fields. */
  function runMlsExtraction(text: string) {
    setMlsFacts(extractMlsFacts(text));
    setMlsApplied(false);
    setMlsNote("");
  }

  async function uploadMlsPdf(file: File) {
    setMlsBusy(true);
    setMlsNote("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch("/api/builder/mls", { method: "POST", body: formData });
      const json = (await res.json()) as {
        ok: boolean; error?: string; text?: string; facts?: MlsFacts;
      };
      if (!json.ok) {
        setMlsNote(json.error ?? "That PDF couldn't be read.");
        return;
      }
      // The sheet's text lands in the same box paste-in uses, so it
      // travels with the packet identically; the facts wait for review.
      setMlsText(json.text ?? "");
      setMlsFacts(json.facts ?? null);
      setMlsApplied(false);
    } catch {
      setMlsNote("That upload didn't go through — try again, or paste the MLS text instead.");
    } finally {
      setMlsBusy(false);
    }
  }

  function setMlsFact(key: keyof MlsFacts, value: string) {
    setMlsFacts((f) => (f ? { ...f, [key]: value } : f));
    setMlsApplied(false);
  }

  function confirmMlsFacts() {
    if (!mlsFacts) return;
    setListing((l) => ({
      ...l,
      address: mlsFacts.address || l.address,
      city: mlsFacts.city || l.city,
      state: mlsFacts.state || l.state,
      zip: mlsFacts.zip || l.zip,
      price: mlsFacts.price || l.price,
      beds: mlsFacts.beds || l.beds,
      baths: mlsFacts.baths || l.baths,
      sqft: mlsFacts.sqft || l.sqft,
      propertyType: mlsFacts.propertyType || l.propertyType,
      yearBuilt: mlsFacts.yearBuilt || l.yearBuilt,
      description: mlsFacts.description || l.description,
      lotSize: mlsFacts.lotSize || l.lotSize,
      hoaFees: mlsFacts.hoaFees || l.hoaFees,
      parking: mlsFacts.parking || l.parking,
      pool: mlsFacts.pool || l.pool,
      keyFeatures: mlsFacts.keyFeatures || l.keyFeatures,
    }));
    setMlsExtractedJson(JSON.stringify(mlsFacts));
    // The same facts seed Carol's knowledge source when it's empty —
    // the downstream place paste-in has always fed.
    setKnowledgeSource((prev) => prev || mlsFactsSummary(mlsFacts));
    setMlsApplied(true);
  }
  function setRoom(i: number, patch: Partial<RoomState>) {
    setRooms((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addRoom() {
    if (rooms.length >= 4) return;
    setRooms((rs) => [...rs, { name: "", facts: "", script: "", seconds: 20, photo: null, directionNotes: "" }]);
  }
  function removeRoom(i: number) {
    setRooms((rs) => rs.filter((_, idx) => idx !== i));
  }

  /* Host voice samples: hover (desktop) or the Hear button (mobile)
     plays the host speaking the standard line in their matched voice.
     Playing a sample never changes the selection, only one plays at a
     time, and hosts whose sample file doesn't exist yet show no
     control at all. */
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSample, setPlayingSample] = useState<string | null>(null);
  const [samplesAvailable, setSamplesAvailable] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    for (const h of HOSTS) {
      fetch(h.sampleSrc, { method: "HEAD" })
        .then((res) => {
          if (!cancelled && res.ok) setSamplesAvailable((m) => ({ ...m, [h.id]: true }));
        })
        .catch(() => {
          /* Sample not produced yet — the control stays hidden. */
        });
    }
    return () => {
      cancelled = true;
      sampleAudioRef.current?.pause();
    };
  }, []);

  function playSample(hostId: string) {
    const hostDef = HOSTS.find((h) => h.id === hostId);
    if (!hostDef) return;
    if (playingSample === hostId) {
      sampleAudioRef.current?.pause();
      setPlayingSample(null);
      return;
    }
    sampleAudioRef.current?.pause();
    const audio = new Audio(hostDef.sampleSrc);
    sampleAudioRef.current = audio;
    audio.onended = () => setPlayingSample(null);
    audio.onerror = () => {
      setPlayingSample(null);
      setSamplesAvailable((m) => ({ ...m, [hostId]: false }));
    };
    setPlayingSample(hostId);
    void audio.play().catch(() => setPlayingSample(null));
  }

  function hoverSample(hostId: string) {
    if (playingSample !== hostId) playSample(hostId);
  }

  const selectedHost =
    host.avatarKind === "preset" ? (HOSTS.find((h) => h.id === host.avatarId) ?? null) : null;
  const matchedVoice = selectedHost ? matchedVoiceForHost(selectedHost.id) : null;
  const voiceIsMatched =
    Boolean(matchedVoice) && host.voiceKind === "preset" && host.voiceId === matchedVoice?.id;

  const promptSummary = useMemo(() => {
    const presetName = host.avatarKind === "preset"
      ? (HOSTS.find((h) => h.id === host.avatarId)?.name ?? "")
      : "";
    const displayName = (host.displayName ?? "").trim();
    const hostName = host.avatarKind === "preset"
      ? (displayName || presetName)
      : (displayName || "Your own photo as host");
    const renamed =
      host.avatarKind === "preset" && displayName !== "" && displayName !== presetName;
    const voiceName = host.voiceKind === "preset"
      ? (VOICES.find((v) => v.id === host.voiceId)?.name ?? "")
      : "Your own voice";
    const outfit = OUTFIT_PRESETS.find((o) => o.id === wardrobe.presetId)?.label ?? "";
    const placement = LOGO_PLACEMENTS.find((p) => p.id === logoPlacement)?.label ?? "";
    const isMatchedVoice =
      host.voiceKind === "preset" &&
      host.avatarKind === "preset" &&
      voiceById(host.voiceId)?.hostId === host.avatarId;
    // The voice follows the PRESET; the name the host performs under
    // is the display name. When they differ, the brief says both, and
    // instructs production that scripts and intros use the new name.
    const matchedNote = isMatchedVoice
      ? renamed
        ? ` (matched voice of preset ${presetName}, performing under the name ${displayName} — scripts and intros use ${displayName})`
        : ` (${presetName}'s own matched voice)`
      : "";
    return `${hostName} (host${renamed ? `, preset ${presetName}` : ""}), ${voiceName}${matchedNote}. ${outfit}. Logo: ${whiteLabel ? placement : `PropertyPilot logo, ${placement}`}. ${performance.emotion} mood, ${performance.gestures} gestures, ${performance.realism} realism, static camera, host stands and speaks in each photo scene. Welcome at the welcome photo, then ${rooms.map((r) => r.name || "room").join(", ") || "no rooms"}. 9:16, 720p, captions on.`;
  }, [host, wardrobe, logoPlacement, whiteLabel, performance, rooms]);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const packet = {
        listing: {
          address: listing.address, city: listing.city, state: listing.state, zip: listing.zip,
          price: listing.price ? Number(listing.price) : null,
          beds: listing.beds ? Number(listing.beds) : null,
          baths: listing.baths ? Number(listing.baths) : null,
          sqft: listing.sqft ? Number(listing.sqft) : null,
          propertyType: listing.propertyType,
          yearBuilt: listing.yearBuilt ? Number(listing.yearBuilt) : null,
          headline: listing.headline, description: listing.description,
          lotSize: listing.lotSize, hoaFees: listing.hoaFees, parking: listing.parking,
          pool: listing.pool, keyFeatures: listing.keyFeatures,
        },
        mls: { pastedText: mlsText, extractedJson: mlsExtractedJson, approved: mlsApproved },
        welcomeScript,
        welcomeSeconds,
        welcomeDirection: { cameraMovement: "static", cameraCustom: "", avatarAction: "stand-speak", avatarActionCustom: "", notes: "" },
        rooms: rooms.map((r) => ({
          name: r.name, facts: r.facts, script: r.script, seconds: r.seconds || estimateSeconds(r.script),
          direction: { cameraMovement: "static", cameraCustom: "", avatarAction: "stand-speak", avatarActionCustom: "", notes: r.directionNotes },
        })),
        host,
        wardrobe: {
          presetId: wardrobe.presetId,
          presetLabel: OUTFIT_PRESETS.find((o) => o.id === wardrobe.presetId)?.label ?? "",
          top: wardrobe.top, bottom: wardrobe.bottom, notes: wardrobe.notes,
        },
        logo: { placement: logoPlacement, usePropertyPilot: usePpLogo },
        performance,
        whiteLabel,
        voiceAi,
        knowledgeSource,
        intro: {
          enabled: true, seconds: 5,
          headline: intro.headline || listing.address,
          subline: intro.subline || `${listing.city}, ${listing.state}`,
          showAddress: true, showAgent: true, showLogo: true,
        },
        outro: { enabled: true, seconds: 5, headline: outro.headline, contactLine: outro.contactLine, showLogo: true },
        cta,
        agentPhone,
        promptSummary,
      };
      const formData = new FormData();
      formData.set("packet", JSON.stringify(packet));
      if (welcomePhoto) formData.set("welcomePhoto", welcomePhoto);
      rooms.forEach((r, i) => {
        if (r.photo) formData.set(`roomPhoto${i}`, r.photo);
      });
      if (customAvatar) formData.set("customAvatar", customAvatar);
      if (customVoice) formData.set("customVoice", customVoice);
      if (logoFile) formData.set("logoFile", logoFile);
      const res = await fetch("/api/builder/submissions", { method: "POST", body: formData });
      const json = (await res.json()) as { ok: boolean; error?: string; submissionId?: number; ghlStatus?: string; ghlDetail?: string };
      if (!json.ok) throw new Error(json.error ?? "That submission didn't go through.");
      setDone({ id: json.submissionId ?? 0, ghlStatus: json.ghlStatus ?? "", ghlDetail: json.ghlDetail ?? "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That submission didn't go through.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your tour is in — submission #{done.id}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            It is saved on your account and queued for production.
            {done.ghlStatus === "sent"
              ? " The order reached GoHighLevel."
              : done.ghlStatus === "not_configured"
                ? " (GoHighLevel sync is not configured on the server yet — the order is saved and can be re-sent from the admin portal.)"
                : ""}
          </p>
          <Button asChild className="h-12 w-full">
            <Link href="/builder/dashboard">Back to My Tours</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sticky step header — where you are, what's left, and the
          listing you're building, always on screen (phone-first). */}
      <div className="sticky top-0 z-30 -mx-4 space-y-3 border-b bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </p>
          <p className="shrink-0 text-xs text-muted-foreground">{props.packLabel}</p>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {STEPS.map((name, i) => {
            const state = i === step ? "current" : i <= furthest ? "done" : "todo";
            return (
              <button
                key={name}
                type="button"
                disabled={i > furthest}
                onClick={() => goToStep(i)}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  state === "current"
                    ? "border-primary bg-primary text-primary-foreground"
                    : state === "done"
                      ? "border-primary/50 text-primary"
                      : "border-border text-muted-foreground opacity-60"
                }`}
              >
                {i + 1}. {name}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">{STEP_INTROS[step]}</p>
        {(listing.address || welcomePreview) && step > 0 ? (
          <div className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2">
            {welcomePreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={welcomePreview} alt="" className="h-9 w-14 shrink-0 rounded object-cover" />
            ) : null}
            <p className="min-w-0 truncate text-sm">
              <span className="font-medium">{listing.address || "New listing"}</span>
              <span className="text-muted-foreground">
                {listing.city ? ` · ${listing.city}` : ""}
                {listing.price ? ` · $${Number(listing.price).toLocaleString()}` : ""}
              </span>
            </p>
          </div>
        ) : null}
      </div>

      {step === 0 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <div className="space-y-2"><Label>Street address</Label>
            <Input className={inputClass} value={listing.address} onChange={(e) => updateListing("address", e.target.value)} placeholder="14108 Cypress Palm Court" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>City</Label>
              <Input className={inputClass} value={listing.city} onChange={(e) => updateListing("city", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>State</Label>
                <Input className={inputClass} value={listing.state} onChange={(e) => updateListing("state", e.target.value)} /></div>
              <div className="space-y-2"><Label>ZIP</Label>
                <Input className={inputClass} value={listing.zip} onChange={(e) => updateListing("zip", e.target.value)} /></div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>Price ($)</Label>
              <Input className={inputClass} type="number" value={listing.price} onChange={(e) => updateListing("price", e.target.value)} /></div>
            <div className="space-y-2"><Label>Property type</Label>
              <Input className={inputClass} value={listing.propertyType} onChange={(e) => updateListing("propertyType", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div className="space-y-2"><Label>Beds</Label>
              <Input className={inputClass} type="number" value={listing.beds} onChange={(e) => updateListing("beds", e.target.value)} /></div>
            <div className="space-y-2"><Label>Baths</Label>
              <Input className={inputClass} type="number" step="0.5" value={listing.baths} onChange={(e) => updateListing("baths", e.target.value)} /></div>
            <div className="space-y-2"><Label>Sq ft</Label>
              <Input className={inputClass} type="number" value={listing.sqft} onChange={(e) => updateListing("sqft", e.target.value)} /></div>
            <div className="space-y-2"><Label>Year built</Label>
              <Input className={inputClass} type="number" value={listing.yearBuilt} onChange={(e) => updateListing("yearBuilt", e.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label>Headline</Label>
            <Input className={inputClass} value={listing.headline} onChange={(e) => updateListing("headline", e.target.value)} /></div>
          <div className="space-y-2"><Label>Description</Label>
            <Textarea rows={5} value={listing.description} onChange={(e) => updateListing("description", e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>Lot size</Label>
              <Input className={inputClass} value={listing.lotSize} onChange={(e) => updateListing("lotSize", e.target.value)} /></div>
            <div className="space-y-2"><Label>HOA fees</Label>
              <Input className={inputClass} value={listing.hoaFees} onChange={(e) => updateListing("hoaFees", e.target.value)} /></div>
            <div className="space-y-2"><Label>Parking</Label>
              <Input className={inputClass} value={listing.parking} onChange={(e) => updateListing("parking", e.target.value)} /></div>
            <div className="space-y-2"><Label>Pool</Label>
              <Input className={inputClass} value={listing.pool} onChange={(e) => updateListing("pool", e.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label>Key features</Label>
            <Textarea rows={3} value={listing.keyFeatures} onChange={(e) => updateListing("keyFeatures", e.target.value)} /></div>
        </CardContent></Card>
      ) : null}

      {step === 1 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <p className="text-sm text-muted-foreground">Paste the MLS text if you have it — it travels with the packet so production and the Voice AI knowledge base work from the same facts.</p>
          <div className="space-y-2 rounded-lg border p-3">
            <Label>…or upload the MLS sheet (PDF)</Label>
            <Input
              type="file"
              accept="application/pdf"
              className={inputClass}
              disabled={mlsBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadMlsPdf(file);
                e.target.value = "";
              }}
            />
            <p className="text-xs text-muted-foreground">
              {mlsBusy
                ? "Reading the sheet…"
                : "The sheet's text drops into the box below and its facts are extracted for your review — the same extraction as paste-in. A scanned sheet with no text layer can't be read; paste-in stays the fallback."}
            </p>
          </div>
          <Textarea rows={10} value={mlsText} onChange={(e) => setMlsText(e.target.value)} placeholder="Paste MLS text here (optional)" />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" className="h-11" disabled={!mlsText.trim()} onClick={() => runMlsExtraction(mlsText)}>
              Extract the facts
            </Button>
            <span className="text-xs text-muted-foreground">Facts are extracted for review — nothing is applied until you confirm below.</span>
          </div>
          {mlsNote ? <p className="text-sm text-destructive">{mlsNote}</p> : null}
          {mlsFacts ? (
            <div className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
              <p className="text-sm font-semibold">Check the extracted facts before they&apos;re used</p>
              <p className="text-xs text-muted-foreground">
                Edit anything that&apos;s off, then confirm. Until you do, the listing on Step 1 stays exactly as you left it — prefilled is not saved.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["address", "Street address"], ["city", "City"], ["state", "State"], ["zip", "ZIP"],
                  ["price", "Price ($)"], ["beds", "Beds"], ["baths", "Baths"], ["sqft", "Sq ft"],
                  ["yearBuilt", "Year built"], ["propertyType", "Property type"], ["lotSize", "Lot size"],
                  ["hoaFees", "HOA fees"], ["parking", "Parking"], ["pool", "Pool"],
                ] as [keyof MlsFacts, string][]).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs">{label}</Label>
                    <Input className="h-11" value={mlsFacts[key]} onChange={(e) => setMlsFact(key, e.target.value)} />
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Key features &amp; room details</Label>
                <Textarea rows={3} value={mlsFacts.keyFeatures} onChange={(e) => setMlsFact("keyFeatures", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Description (public remarks)</Label>
                <Textarea rows={4} value={mlsFacts.description} onChange={(e) => setMlsFact("description", e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" className="h-11" onClick={confirmMlsFacts}>
                  Use these facts
                </Button>
                <Button type="button" variant="ghost" className="h-11" onClick={() => { setMlsFacts(null); setMlsExtractedJson(""); setMlsApplied(false); }}>
                  Discard
                </Button>
                {mlsApplied ? (
                  <span className="text-sm text-muted-foreground">Applied to the listing on Step 1 — check it there before you submit.</span>
                ) : null}
              </div>
            </div>
          ) : null}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={mlsApproved} onChange={(e) => setMlsApproved(e.target.checked)} className="size-4" />
            This MLS text is approved for use
          </label>
        </CardContent></Card>
      ) : null}

      {step === 2 ? (
        <Card><CardContent className="space-y-6 pt-6">
          <div className="space-y-3">
            <h3 className="font-semibold">Welcome video</h3>
            <div className="space-y-2"><Label>Welcome photo (usually the front exterior)</Label>
              <Input type="file" accept="image/*" className={inputClass} onChange={(e) => setWelcomePhoto(e.target.files?.[0] ?? null)} /></div>
            <div className="space-y-2"><Label>Welcome script (≈{welcomeSeconds}s)</Label>
              <Textarea rows={4} value={welcomeScript} onChange={(e) => setWelcomeScript(e.target.value)} /></div>
            <p className="text-sm text-muted-foreground">Static camera; your host stands and speaks in the photo.</p>
          </div>
          {rooms.map((room, i) => (
            <div key={i} className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Room video {i + 1}</h4>
                <Button variant="ghost" className="text-destructive" onClick={() => removeRoom(i)}>Remove</Button>
              </div>
              <div className="space-y-2"><Label>Room name</Label>
                <Input className={inputClass} value={room.name} onChange={(e) => setRoom(i, { name: e.target.value })} placeholder="Great Room" /></div>
              <div className="space-y-2"><Label>Photo</Label>
                <Input type="file" accept="image/*" className={inputClass} onChange={(e) => setRoom(i, { photo: e.target.files?.[0] ?? null })} /></div>
              <div className="space-y-2"><Label>Facts (dimensions, features)</Label>
                <Textarea rows={2} value={room.facts} onChange={(e) => setRoom(i, { facts: e.target.value })} /></div>
              <div className="space-y-2"><Label>Script</Label>
                <Textarea rows={3} value={room.script} onChange={(e) => setRoom(i, { script: e.target.value, seconds: estimateSeconds(e.target.value) })} /></div>
              <div className="space-y-2"><Label>Director's notes (optional)</Label>
                <Input className={inputClass} value={room.directionNotes} onChange={(e) => setRoom(i, { directionNotes: e.target.value })} placeholder="Host stands by the island, kitchen behind" /></div>
            </div>
          ))}
          {rooms.length < 4 ? (
            <Button variant="outline" className="h-12 w-full" onClick={addRoom}>+ Add a room video ({rooms.length}/4)</Button>
          ) : (
            <p className="text-sm text-muted-foreground">Four room videos is the full set — plus the welcome video, that's the five videos in every tour.</p>
          )}
        </CardContent></Card>
      ) : null}

      {step === 3 ? (
        <Card><CardContent className="space-y-6 pt-6">
          <div className="space-y-3">
            <h3 className="font-semibold">Your host</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {HOSTS.map((h) => (
                <div key={h.id} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setHost((s) => {
                        const matched = matchedVoiceForHost(h.id);
                        return {
                          ...s,
                          avatarKind: "preset",
                          avatarId: h.id,
                          // The name field starts from the preset's
                          // own name; the member can rename from there.
                          displayName: h.name,
                          // Picking a host picks their matched voice too
                          // (unless the member is using their own voice).
                          ...(s.voiceKind === "preset" && matched
                            ? { voiceKind: "preset", voiceId: matched.id }
                            : {}),
                        };
                      })
                    }
                    onMouseEnter={() => {
                      if (samplesAvailable[h.id] && window.matchMedia("(hover: hover)").matches) {
                        hoverSample(h.id);
                      }
                    }}
                    className={`w-full rounded-lg border p-3 text-left ${host.avatarKind === "preset" && host.avatarId === h.id ? "border-primary bg-primary/5" : "border-border"} ${samplesAvailable[h.id] ? "pr-14" : ""}`}
                  >
                    <span className="block font-medium">{h.name}</span>
                    <span className="block text-xs text-muted-foreground">{h.blurb}</span>
                  </button>
                  {samplesAvailable[h.id] ? (
                    <button
                      type="button"
                      aria-label={playingSample === h.id ? `Stop ${h.name}'s sample` : `Hear ${h.name}`}
                      onClick={() => playSample(h.id)}
                      className="absolute right-2 top-2 rounded-full border border-border bg-background px-2 py-1 text-xs font-medium"
                    >
                      {playingSample === h.id ? "■ Stop" : "▶ Hear"}
                    </button>
                  ) : null}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setHost((s) => ({
                    ...s,
                    avatarKind: "custom",
                    // A preset's name isn't yours — clear it so your
                    // own name goes in the same field below.
                    displayName: HOSTS.some((x) => x.name === s.displayName) ? "" : s.displayName,
                  }))
                }
                className={`rounded-lg border p-3 text-left ${host.avatarKind === "custom" ? "border-primary bg-primary/5" : "border-border"}`}
              >
                <span className="block font-medium">Be your own host</span>
                <span className="block text-xs text-muted-foreground">Upload your photo</span>
              </button>
            </div>
            {host.avatarKind === "custom" ? (
              <div className="space-y-2">
                <Label>Your photo (head and shoulders works best)</Label>
                <Input type="file" accept="image/*" className={inputClass} onChange={(e) => setCustomAvatar(e.target.files?.[0] ?? null)} />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Host&apos;s name on this tour</Label>
              <Input
                className={inputClass}
                value={host.displayName}
                onChange={(e) => setHost((s) => ({ ...s, displayName: e.target.value }))}
                placeholder={host.avatarKind === "preset" ? (selectedHost?.name ?? "") : "Your name as host"}
              />
              <p className="text-xs text-muted-foreground">
                {host.avatarKind === "preset"
                  ? `Not stuck with the preset's name — rename ${selectedHost?.name ?? "your host"} for this tour and the scripts, intros and tour paperwork use the new name. The voice stays ${selectedHost?.name ?? "the preset"}'s matched voice, and the voice sample still introduces ${selectedHost?.name ?? "the preset"} by their own name — it's a demo of the voice.`
                  : "Your name as it should be announced and shown for this tour."}
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Voice</h3>
            {selectedHost && matchedVoice ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setHost((s) => ({ ...s, voiceKind: "preset", voiceId: matchedVoice.id }))}
                  className={`w-full rounded-lg border p-3 text-left ${voiceIsMatched ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <span className="font-medium">{matchedVoice.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {selectedHost.name}&apos;s own voice — matched to {selectedHost.name}, picked automatically.
                    You can still choose any other voice below, or use your own.
                  </span>
                </button>
                <p className="pt-1 text-sm font-medium">Other voices</p>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICES.filter((v) => !matchedVoice || v.id !== matchedVoice.id).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setHost((s) => ({ ...s, voiceKind: "preset", voiceId: v.id }))}
                  className={`rounded-lg border p-3 text-left ${host.voiceKind === "preset" && host.voiceId === v.id ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <span className="font-medium">{v.name}</span>
                  {v.hostId && v.hostId !== selectedHost?.id ? (
                    <span className="block text-xs text-muted-foreground">
                      {HOSTS.find((h) => h.id === v.hostId)?.name}&apos;s voice
                    </span>
                  ) : null}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setHost((s) => ({ ...s, voiceKind: "custom" }))}
                className={`rounded-lg border p-3 text-left ${host.voiceKind === "custom" ? "border-primary bg-primary/5" : "border-border"}`}
              >
                <span className="font-medium">Use your own voice</span>
                <span className="block text-xs text-muted-foreground">Upload a 30–60 second sample</span>
              </button>
            </div>
            {host.voiceKind === "custom" ? (
              <div className="space-y-2">
                <Label>Your voice sample (under 20 MB)</Label>
                <Input type="file" accept="audio/*" className={inputClass} onChange={(e) => setCustomVoice(e.target.files?.[0] ?? null)} />
              </div>
            ) : null}
          </div>
          {host.avatarKind === "custom" || host.voiceKind === "custom" ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-4"
                checked={host.rightsConfirmed}
                onChange={(e) => setHost((s) => ({ ...s, rightsConfirmed: e.target.checked }))}
              />
              These are mine to use. By uploading my own photo and/or voice, I confirm they are of me (or I have the person's permission) and I have the right to use them in these videos.
            </label>
          ) : null}
        </CardContent></Card>
      ) : null}

      {step === 4 ? (
        <Card><CardContent className="space-y-6 pt-6">
          <div className="space-y-3">
            <h3 className="font-semibold">Outfit</h3>
            <select className={selectClass} value={wardrobe.presetId} onChange={(e) => setWardrobe((w) => ({ ...w, presetId: e.target.value }))}>
              {OUTFIT_PRESETS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
            {wardrobe.presetId === "custom" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label>Top — colour and style</Label>
                  <Input className={inputClass} value={wardrobe.top} onChange={(e) => setWardrobe((w) => ({ ...w, top: e.target.value }))} /></div>
                <div className="space-y-2"><Label>Bottom — skirt, pants, colour</Label>
                  <Input className={inputClass} value={wardrobe.bottom} onChange={(e) => setWardrobe((w) => ({ ...w, bottom: e.target.value }))} /></div>
              </div>
            ) : null}
            <div className="space-y-2"><Label>Anything else about the look? (optional)</Label>
              <Input className={inputClass} value={wardrobe.notes} onChange={(e) => setWardrobe((w) => ({ ...w, notes: e.target.value }))} /></div>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Logo</h3>
            {!whiteLabel ? (
              <>
                <p className="text-sm">
                  This tour carries the <strong>PropertyPilot logo</strong>. Using your own logo — or no logo at all — comes with the White Label add-on (+${WHITE_LABEL_PRICE_DOLLARS} per listing).
                </p>
                <div className="space-y-2"><Label>Where should the logo appear?</Label>
                  <select className={selectClass} value={logoPlacement} onChange={(e) => setLogoPlacement(e.target.value)}>
                    {STANDARD_LOGO_PLACEMENTS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <Button type="button" variant="outline" className="h-11" onClick={() => setWhiteLabel(true)}>
                  Add White Label to this tour (+${WHITE_LABEL_PRICE_DOLLARS})
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm">White Label is on this tour (+${WHITE_LABEL_PRICE_DOLLARS}) — your branding, your choice.</p>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4" checked={usePpLogo} onChange={(e) => setUsePpLogo(e.target.checked)} />
                  Use the PropertyPilot logo
                </label>
                {!usePpLogo && logoPlacement !== "none" ? (
                  <div className="space-y-2"><Label>Upload your logo</Label>
                    <Input type="file" accept="image/*" className={inputClass} onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} /></div>
                ) : null}
                <div className="space-y-2"><Label>Where should the logo appear?</Label>
                  <select className={selectClass} value={logoPlacement} onChange={(e) => setLogoPlacement(e.target.value)}>
                    {LOGO_PLACEMENTS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <Button type="button" variant="ghost" className="h-11" onClick={() => setWhiteLabel(false)}>
                  Remove White Label
                </Button>
              </>
            )}
          </div>
        </CardContent></Card>
      ) : null}

      {step === 5 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <div className="space-y-2"><Label>Mood</Label>
            <select className={selectClass} value={performance.emotion} onChange={(e) => setPerformance((p) => ({ ...p, emotion: e.target.value }))}>
              <option value="warm">Warm</option>
              <option value="enthusiastic">Enthusiastic</option>
              <option value="calm">Calm</option>
              <option value="professional">Professional</option>
            </select></div>
          <div className="space-y-2"><Label>Hand gestures</Label>
            <select className={selectClass} value={performance.gestures} onChange={(e) => setPerformance((p) => ({ ...p, gestures: e.target.value }))}>
              <option value="still">Still</option>
              <option value="subtle">Subtle</option>
              <option value="natural">Natural</option>
              <option value="expressive">Expressive</option>
            </select></div>
          <div className="space-y-2"><Label>Realism</Label>
            <select className={selectClass} value={performance.realism} onChange={(e) => setPerformance((p) => ({ ...p, realism: e.target.value }))}>
              <option value="standard">Standard</option>
              <option value="high">High realism</option>
              <option value="maximum">Maximum realism</option>
            </select></div>
        </CardContent></Card>
      ) : null}

      {step === 6 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-4" checked={voiceAi} onChange={(e) => setVoiceAi(e.target.checked)} />
            <span>
              <strong>Add Voice AI (+${VOICE_AI_PRICE_DOLLARS} per listing)</strong> — Carol answers buyer questions about this home by phone and on the tour page, from the facts below. 60 included minutes.
            </span>
          </label>
          {voiceAi ? (
            <div className="space-y-2"><Label>What Carol can say about this home (facts only)</Label>
              <Textarea rows={6} value={knowledgeSource} onChange={(e) => setKnowledgeSource(e.target.value)} placeholder="Price, beds, baths, sq ft, year built, pool, lanai, garage…" /></div>
          ) : null}
          <div className="rounded-lg bg-muted p-4 text-sm">
            Output: <strong>9:16 vertical · 720p · captions on</strong> — set for every tour, made for phones and social.
          </div>
        </CardContent></Card>
      ) : null}

      {step === 7 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>Intro headline</Label>
              <Input className={inputClass} value={intro.headline} onChange={(e) => setIntro((v) => ({ ...v, headline: e.target.value }))} placeholder={listing.address || "Address"} /></div>
            <div className="space-y-2"><Label>Intro subline</Label>
              <Input className={inputClass} value={intro.subline} onChange={(e) => setIntro((v) => ({ ...v, subline: e.target.value }))} placeholder="City, State" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>Outro headline</Label>
              <Input className={inputClass} value={outro.headline} onChange={(e) => setOutro((v) => ({ ...v, headline: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Outro contact line</Label>
              <Input className={inputClass} value={outro.contactLine} onChange={(e) => setOutro((v) => ({ ...v, contactLine: e.target.value }))} placeholder="Call or text (239) 555-0111" /></div>
          </div>
          <div className="space-y-2"><Label>Call to action</Label>
            <select className={selectClass} value={cta.choice} onChange={(e) => setCta((c) => ({ ...c, choice: e.target.value }))}>
              {CTA_CHOICES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select></div>
          {cta.choice === "custom" ? (
            <div className="space-y-2"><Label>Custom CTA text</Label>
              <Input className={inputClass} value={cta.customText} onChange={(e) => setCta((c) => ({ ...c, customText: e.target.value }))} /></div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>CTA phone</Label>
              <Input className={inputClass} value={cta.phone} onChange={(e) => setCta((c) => ({ ...c, phone: e.target.value }))} /></div>
            <div className="space-y-2"><Label>CTA email</Label>
              <Input className={inputClass} value={cta.email} onChange={(e) => setCta((c) => ({ ...c, email: e.target.value }))} /></div>
          </div>
          <div className="space-y-2"><Label>Spoken CTA line</Label>
            <Input className={inputClass} value={cta.spokenLine} onChange={(e) => setCta((c) => ({ ...c, spokenLine: e.target.value }))} /></div>
          <div className="space-y-2"><Label>Your contact phone (travels with the packet)</Label>
            <Input className={inputClass} value={agentPhone} onChange={(e) => setAgentPhone(e.target.value)} /></div>
        </CardContent></Card>
      ) : null}

      {step === 8 ? (
        <Card><CardContent className="space-y-4 pt-6">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Listing</dt><dd className="font-medium">{listing.address}, {listing.city}, {listing.state} {listing.zip}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-medium">{listing.price ? `$${Number(listing.price).toLocaleString()}` : "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Videos</dt><dd className="font-medium">Welcome + {rooms.length} room{rooms.length === 1 ? "" : "s"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Host</dt><dd className="font-medium">{host.avatarKind === "preset" ? <>{(host.displayName ?? "").trim() || (selectedHost?.name ?? "")}{(host.displayName ?? "").trim() && selectedHost && (host.displayName ?? "").trim() !== selectedHost.name ? ` (preset ${selectedHost.name})` : ""}</> : ((host.displayName ?? "").trim() || "Your photo")}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Voice</dt><dd className="font-medium">{host.voiceKind === "preset" ? (VOICES.find((v) => v.id === host.voiceId)?.name ?? "") : "Your voice"}{voiceIsMatched && selectedHost ? ((host.displayName ?? "").trim() && (host.displayName ?? "").trim() !== selectedHost.name ? ` (${selectedHost.name}'s own voice, performing as ${(host.displayName ?? "").trim()})` : ` (${selectedHost.name}'s own voice)`) : ""}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Logo</dt><dd className="font-medium">{whiteLabel ? "Your branding (White Label)" : "PropertyPilot logo"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Voice AI</dt><dd className="font-medium">{voiceAi ? `Included (+$${VOICE_AI_PRICE_DOLLARS})` : "Not included"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">White Label</dt><dd className="font-medium">{whiteLabel ? `Included (+$${WHITE_LABEL_PRICE_DOLLARS})` : "Not included"}</dd></div>
          </dl>
          <p className="text-sm text-muted-foreground">
            No per-tour charge — the two add-ons above are the only extras a tour can carry,
            and they apply only when you choose them.
          </p>
          <div className="space-y-2">
            <Label>How production will make it (summary)</Label>
            <Textarea rows={4} value={promptSummary} readOnly />
          </div>
          <p className="text-sm text-muted-foreground">
            Submitting uses one of your {props.packLabel} slots. Your tour page will live at {props.subdomain}.propertypilot.app.
          </p>
        </CardContent></Card>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {/* Sticky action bar — the one primary action for this step is
          always under the thumb, and it names what comes next. */}
      <div className="sticky bottom-0 z-30 -mx-4 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        {step > 0 ? (
          <Button variant="outline" className="h-12 flex-1" onClick={() => setStep((s) => s - 1)}>
            ← Back
          </Button>
        ) : null}
        {step < STEPS.length - 1 ? (
          <Button className="h-12 flex-[2]" onClick={() => goToStep(step + 1)}>
            Continue — {STEPS[step + 1]} →
          </Button>
        ) : (
          <Button className="h-12 flex-[2]" disabled={busy} onClick={submit}>
            {busy ? "Submitting…" : "Submit this tour"}
          </Button>
        )}
      </div>
    </div>
  );
}
