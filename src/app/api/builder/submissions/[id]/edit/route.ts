import { NextResponse } from "next/server";

import { getCurrentAccount, logActivity } from "@/lib/builder/auth";
import { propertyCodeFromAddress } from "@/lib/builder/config";
import { builderDb } from "@/lib/builder/db";
import { postOrderToGhl } from "@/lib/builder/ghl";
import {
  accountOwnsSubmission,
  buildOrderPayload,
  getSubmission,
  type ListingInput,
} from "@/lib/builder/service";

interface RoomEdit {
  name: string;
  facts: string;
  script: string;
}

interface Edits {
  listing: ListingInput;
  mls?: { pastedText: string; extractedJson: string; approved: boolean };
  welcomeScript: string;
  rooms: RoomEdit[];
  intro: { headline: string; subline: string };
  outro: { headline: string; contactLine: string };
  cta: {
    choice: string; customText: string; placement: string;
    phone: string; email: string; link: string; spokenLine: string;
  };
  knowledgeSource?: string;
  promptSummary?: string;
}

/**
 * Edit a submitted tour's facts and text IN PLACE — same submission, same
 * slot, revision count stamped, and the revised order re-sent to the
 * GoHighLevel orders webhook marked as a revision. Photos, host, voice,
 * wardrobe, logo, performance and pack are never touched here.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
    }
    const { id } = await params;
    const submission = await getSubmission(Number(id));
    if (!submission) {
      return NextResponse.json({ ok: false, error: "That tour no longer exists." }, { status: 404 });
    }
    if (!(await accountOwnsSubmission(account, submission))) {
      return NextResponse.json(
        { ok: false, error: "That tour isn't on your account, so it can't be edited from here." },
        { status: 403 },
      );
    }
    if (submission.status !== "submitted") {
      return NextResponse.json(
        { ok: false, error: "This tour is already in production, so its facts are locked. Contact PropertyPilot for changes." },
        { status: 409 },
      );
    }
    const body = (await request.json()) as { edits?: Edits };
    const edits = body.edits;
    if (!edits?.listing?.address || !edits.welcomeScript?.trim()) {
      return NextResponse.json(
        { ok: false, error: "The listing facts and welcome script are required." },
        { status: 400 },
      );
    }
    if ((edits.rooms ?? []).length > 4) {
      return NextResponse.json(
        { ok: false, error: "A tour has at most four room videos." },
        { status: 400 },
      );
    }

    const packet = { ...submission.packet };
    packet.listing = { ...(packet.listing as ListingInput), ...edits.listing };
    packet.propertyCode = propertyCodeFromAddress(edits.listing.address);
    if (edits.mls) packet.mls = edits.mls;
    const welcome = { ...(packet.welcome as { script: string; seconds: number }) };
    welcome.script = edits.welcomeScript;
    packet.welcome = welcome;
    const oldRooms = (packet.rooms as Record<string, unknown>[]) ?? [];
    packet.rooms = (edits.rooms ?? []).map((room, i) => ({
      ...(oldRooms[i] ?? {}),
      name: room.name,
      facts: room.facts,
      script: room.script,
    }));
    const intro = { ...(packet.intro as Record<string, unknown>) };
    intro.headline = edits.intro.headline;
    intro.subline = edits.intro.subline;
    packet.intro = intro;
    const outro = { ...(packet.outro as Record<string, unknown>) };
    outro.headline = edits.outro.headline;
    outro.contactLine = edits.outro.contactLine;
    packet.outro = outro;
    packet.cta = edits.cta;
    if (typeof edits.promptSummary === "string") packet.promptSummary = edits.promptSummary;
    if (typeof edits.knowledgeSource === "string") {
      const voiceAi = { ...(packet.voiceAi as Record<string, unknown>) };
      voiceAi.knowledgeSource = edits.knowledgeSource;
      packet.voiceAi = voiceAi;
    }

    const revision = submission.revision + 1;
    const payload = buildOrderPayload({ submissionId: submission.id, account, packet, revision });
    const ghl = await postOrderToGhl(payload);

    const db = builderDb();
    const { error } = await db
      .from("builder_submissions")
      .update({
        packet,
        property_code: propertyCodeFromAddress(edits.listing.address),
        revision,
        ghl_status: ghl.status,
        ghl_detail: ghl.detail,
        updated_at: new Date().toISOString(),
      })
      .eq("id", submission.id);
    if (error) throw new Error(error.message);
    await logActivity(
      account.id,
      "tour_edited",
      `${edits.listing.address} — submission #${submission.id} updated (revision ${revision})`,
    );
    return NextResponse.json({ ok: true, id: submission.id, revision, ghlStatus: ghl.status, ghlDetail: ghl.detail });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That edit didn't save." },
      { status: 400 },
    );
  }
}
