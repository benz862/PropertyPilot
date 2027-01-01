import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { getCurrentAccount, logActivity, newToken } from "@/lib/builder/auth";
import {
  HOSTS,
  VOICES,
  packByTier,
  propertyCodeFromAddress,
  voiceById,
} from "@/lib/builder/config";
import { builderDb, type BuilderSubmission } from "@/lib/builder/db";
import { postOrderToGhl } from "@/lib/builder/ghl";
import {
  buildOrderPayload,
  computePricing,
  packOwner,
  sendSubmissionEmails,
  slotUsage,
  type ListingInput,
} from "@/lib/builder/service";

const BUCKET = "builder-uploads";

async function uploadFile(
  file: File,
  path: string,
): Promise<string> {
  const db = builderDb();
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await db.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: true,
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  const { data } = db.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

interface RoomInput {
  name: string;
  facts: string;
  script: string;
  seconds: number;
  direction: { cameraMovement: string; cameraCustom: string; avatarAction: string; avatarActionCustom: string; notes: string };
}

export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const owner = await packOwner(account);
    if (!owner.pack_active || !owner.pack_tier) {
      throw new Error("Submitting a tour needs an account with an active pack.");
    }
    const usage = await slotUsage(owner);
    if (usage.remaining <= 0) {
      throw new Error("All of your pack's slots are in use. Mark a tour sold or buy another pack.");
    }

    const form = await request.formData();
    const raw = form.get("packet");
    if (typeof raw !== "string") throw new Error("Missing tour details.");
    const input = JSON.parse(raw) as Record<string, unknown>;

    const listing = input.listing as ListingInput;
    if (!listing?.address || !listing?.city || !listing?.state || !listing?.zip) {
      throw new Error("The listing needs an address, city, state and ZIP.");
    }
    if (!listing.headline || !listing.description) {
      throw new Error("The listing needs a headline and description.");
    }
    const welcomeScript = String(input.welcomeScript ?? "");
    if (!welcomeScript.trim()) throw new Error("The welcome video needs a script.");
    const rooms = (input.rooms as RoomInput[]) ?? [];
    if (rooms.length > 4) throw new Error("A tour has at most four room videos.");
    for (const room of rooms) {
      if (!room.name?.trim() || !room.script?.trim()) {
        throw new Error("Every room video needs a name and a script.");
      }
    }

    const host = input.host as {
      avatarKind: string; avatarId: string; voiceKind: string; voiceId: string; rightsConfirmed: boolean;
    };
    if (host.avatarKind === "preset" && !HOSTS.some((h) => h.id === host.avatarId)) {
      throw new Error("Choose one of the preset hosts, or upload your own photo.");
    }
    if (host.voiceKind === "preset" && !VOICES.some((v) => v.id === host.voiceId)) {
      throw new Error("Choose one of the preset voices, or upload your own sample.");
    }
    if ((host.avatarKind === "custom" || host.voiceKind === "custom") && !host.rightsConfirmed) {
      throw new Error("Confirm you have the right to use your own photo and/or voice.");
    }

    const whiteLabel = Boolean(input.whiteLabel);
    const voiceAi = Boolean(input.voiceAi);
    const folder = `submissions/${randomUUID()}`;

    const welcomePhoto = form.get("welcomePhoto");
    if (!(welcomePhoto instanceof File) || welcomePhoto.size === 0) {
      throw new Error("The welcome video needs a photo — usually the front exterior.");
    }
    const welcomePhotoUrl = await uploadFile(welcomePhoto, `${folder}/welcome-photo`);

    const roomPhotoUrls: string[] = [];
    const roomPhotoNames: string[] = [];
    for (let i = 0; i < rooms.length; i++) {
      const photo = form.get(`roomPhoto${i}`);
      if (!(photo instanceof File) || photo.size === 0) {
        throw new Error(`Room ${i + 1} needs a photo.`);
      }
      roomPhotoUrls.push(await uploadFile(photo, `${folder}/room-${i + 1}-photo`));
      roomPhotoNames.push(photo.name);
    }

    let customAvatarUrl: string | null = null;
    let customAvatarName: string | null = null;
    if (host.avatarKind === "custom") {
      const file = form.get("customAvatar");
      if (!(file instanceof File) || file.size === 0) throw new Error("Upload your host photo.");
      customAvatarUrl = await uploadFile(file, `${folder}/custom-avatar`);
      customAvatarName = file.name;
    }
    let customVoiceUrl: string | null = null;
    let customVoiceName: string | null = null;
    if (host.voiceKind === "custom") {
      const file = form.get("customVoice");
      if (!(file instanceof File) || file.size === 0) throw new Error("Upload your voice sample.");
      if (file.size > 20 * 1024 * 1024) throw new Error("Voice sample must be under 20 MB.");
      customVoiceUrl = await uploadFile(file, `${folder}/custom-voice`);
      customVoiceName = file.name;
    }

    /* Branding rule (Glenn, Jan 1 2027): standard tours are locked to the
       PropertyPilot logo — no custom upload, no "none" placement. White Label
       unlocks both. Enforced here on the server, whatever the form sent. */
    const logoInput = input.logo as { placement: string; usePropertyPilot: boolean };
    let logo: Record<string, unknown>;
    if (!whiteLabel) {
      logo = {
        placement: logoInput?.placement && logoInput.placement !== "none" ? logoInput.placement : "chest-left",
        fileName: "propertypilot-logo",
        enforced: "propertypilot",
      };
    } else if (logoInput?.placement === "none") {
      logo = { placement: "none", fileName: null };
    } else {
      const logoFile = form.get("logoFile");
      if (logoFile instanceof File && logoFile.size > 0) {
        const url = await uploadFile(logoFile, `${folder}/logo`);
        logo = { placement: logoInput.placement || "chest-left", fileName: logoFile.name, url };
      } else if (logoInput?.usePropertyPilot) {
        logo = { placement: logoInput.placement || "chest-left", fileName: "propertypilot-logo" };
      } else {
        throw new Error("A visible logo placement needs a logo image — upload one or use the PropertyPilot logo.");
      }
    }

    const pack = packByTier(owner.pack_tier);
    if (!pack) throw new Error("Your pack could not be read. Contact PropertyPilot.");
    const pricing = computePricing({ voiceAi, whiteLabel });
    const welcomeSeconds = Number(input.welcomeSeconds ?? 25) || 25;
    const totalSeconds =
      welcomeSeconds + rooms.reduce((sum, r) => sum + (Number(r.seconds) || 20), 0);

    const packet: Record<string, unknown> = {
      agent: {
        name: account.name,
        email: account.email,
        phone: (input.agentPhone as string) || account.phone,
        brokerage: account.brokerage,
      },
      listing,
      pack: {
        tier: pack.tier,
        label: pack.label,
        slots: pack.slots,
        priceDollars: pack.priceDollars,
        perListingDollars: pack.perListingDollars,
        billing: pack.billing,
      },
      mls: input.mls ?? { pastedText: "", extractedJson: "", approved: false },
      welcome: { script: welcomeScript, seconds: welcomeSeconds },
      welcomeDirection: input.welcomeDirection ?? {
        cameraMovement: "static", cameraCustom: "", avatarAction: "stand-speak", avatarActionCustom: "", notes: "",
      },
      welcomePhotoName: welcomePhoto.name,
      rooms: rooms.map((room, i) => ({ ...room, photoName: roomPhotoNames[i] ?? "" })),
      host: {
        avatarKind: host.avatarKind,
        avatarId: host.avatarKind === "preset" ? host.avatarId : null,
        avatarName:
          host.avatarKind === "preset"
            ? (HOSTS.find((h) => h.id === host.avatarId)?.name ?? "")
            : "Your photo",
        voiceKind: host.voiceKind,
        voiceId: host.voiceKind === "preset" ? host.voiceId : null,
        voiceName:
          host.voiceKind === "preset"
            ? (VOICES.find((v) => v.id === host.voiceId)?.name ?? "")
            : "Your voice",
        customAvatarName,
        customVoiceName,
        rightsConfirmed: Boolean(host.rightsConfirmed),
        // When the chosen preset voice is the selected host's matched
        // "own voice", record which host it belongs to.
        voiceMatchedHostId:
          host.voiceKind === "preset" &&
          host.avatarKind === "preset" &&
          voiceById(host.voiceId)?.hostId === host.avatarId
            ? host.avatarId
            : null,
        voiceMatchedHostName:
          host.voiceKind === "preset" &&
          host.avatarKind === "preset" &&
          voiceById(host.voiceId)?.hostId === host.avatarId
            ? (HOSTS.find((h) => h.id === host.avatarId)?.name ?? null)
            : null,
      },
      wardrobe: input.wardrobe ?? { presetId: "as-pictured", presetLabel: "As pictured on the host", top: "", bottom: "", notes: "" },
      logo,
      performance: input.performance ?? { emotion: "warm", gestures: "natural", realism: "high" },
      branding: {
        mode: whiteLabel ? "white-label" : "standard",
        whiteLabelFeeDollars: whiteLabel ? pricing.whiteLabelDollars : 0,
      },
      voiceAi: {
        included: voiceAi,
        priceDollars: voiceAi ? pricing.voiceAiDollars : 0,
        includedMinutes: voiceAi ? 60 : 0,
        topUpMinutes: 0,
        topUpDollars: 0,
        engine: "OpenAI Realtime",
        knowledgeSource: String(input.knowledgeSource ?? ""),
        usesTourVoice: true,
      },
      doneForYou: { included: false, totalDollars: 0, perListingDollars: 0 },
      output: { aspectRatio: "9:16", resolution: "720p", captions: true, includeCardsInRuntime: true },
      intro: input.intro ?? { enabled: true, seconds: 5, headline: listing.address, subline: `${listing.city}, ${listing.state}`, showAddress: true, showAgent: true, showLogo: true },
      outro: input.outro ?? { enabled: true, seconds: 5, headline: "Book your private showing", contactLine: "", showLogo: true },
      cta: input.cta ?? { choice: "book-showing", customText: "", placement: "both", phone: account.phone, email: account.email, link: "", spokenLine: "" },
      pricing,
      delivery: {
        brandingNote: "",
        contents: ["Welcome video", "4 room videos", "QR signs"],
        hosting: "hosted",
        subdomain: account.personal_subdomain,
        personalSubdomain: account.personal_subdomain,
      },
      propertyCode: propertyCodeFromAddress(listing.address),
      promptSummary: String(input.promptSummary ?? ""),
      totals: { totalSeconds, creditsLaunch: 0, creditsStandard: 0 },
      adminUnlimited: false,
      stripePrices: { voiceAi: "price_1UpSkgDzwkYa5R1FJrTcil3e", whiteLabel: "", doneForYouOneOff: "" },
      media: {
        welcomePhotoUrl,
        roomPhotoUrls,
        logoUrl: (logo.url as string) ?? null,
        customAvatarUrl,
        customVoiceUrl,
      },
    };

    const db = builderDb();
    const { data, error } = await db
      .from("builder_submissions")
      .insert({
        account_id: account.id,
        manage_token: newToken(),
        packet,
        property_code: propertyCodeFromAddress(listing.address),
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const submission = data as { id: number; manage_token: string };

    const payload = buildOrderPayload({ submissionId: submission.id, account, packet });
    const ghl = await postOrderToGhl(payload);
    const emailStatus = await sendSubmissionEmails({
      submission: data as BuilderSubmission,
      account,
    });
    await db
      .from("builder_submissions")
      .update({ ghl_status: ghl.status, ghl_detail: ghl.detail, email_status: emailStatus })
      .eq("id", submission.id);
    await logActivity(
      account.id,
      "tour_submitted",
      `${listing.address}, ${listing.city} — submission #${submission.id}`,
    );

    return NextResponse.json({
      ok: true,
      submissionId: submission.id,
      manageToken: submission.manage_token,
      ghlStatus: ghl.status,
      ghlDetail: ghl.detail,
      emailStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That submission didn't go through." },
      { status: 400 },
    );
  }
}
