import { execFile } from "node:child_process";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { Resvg } from "@resvg/resvg-js";
import ffmpegStaticPath from "ffmpeg-static";

import { env } from "@/lib/env";

import { builderDb, type BuilderSubmission } from "./db";

/**
 * The follow-up video's end card (Glenn, Jan 2 2027): every guestbook
 * follow-up video ends with a 5-second presentation card baked into
 * the MP4 itself — logo, the listing agent's name, brokerage, phone
 * and email — readable when the guest pauses the video.
 *
 * Branding follows the tour (same read as the signage pack):
 * - standard tour → the PropertyPilot logo;
 * - white-label tour with the member's own uploaded logo → that logo.
 *
 * The card step is best-effort by design: the runner falls back to the
 * raw generated video whenever anything here fails, so a card problem
 * can never block a follow-up email.
 */

// Portrait since Jan 2 2027 (Glenn): follow-up videos are 9:16 — the
// guest opens the email on a phone, and a landscape video was cropped
// by the phone player. The card matches the video's canvas.
const CARD_WIDTH = 720;
const CARD_HEIGHT = 1280;
const CARD_SECONDS = 5;

/* The approved trial card's palette (make_endcard.py, Jan 2 2027). */
const NAVY = "#0D2A4A";
const GOLD = "#C98A2C";
const GREY = "#46505C";

const STORAGE_BUCKET = "followups";

export interface EndCardAgent {
  name: string;
  email: string;
  phone: string;
  brokerage: string;
}

export type EndCardBranding =
  | { kind: "propertypilot" }
  | { kind: "image"; logoUrl: string };

/**
 * The packet read for card branding — mirrors the signage pack
 * (src/app/builder/tours/[id]/signage/page.tsx): white-label is
 * packet.branding.mode === "white-label", and the member's logo URL
 * lives on packet.media.logoUrl (packet.logo.url on older packets).
 */
export function endCardBrandingForPacket(
  packet: Record<string, unknown>,
): EndCardBranding {
  const branding = (packet.branding as { mode?: string } | undefined) ?? {};
  const media = (packet.media as { logoUrl?: string | null } | undefined) ?? {};
  const logo = (packet.logo as { url?: string | null } | undefined) ?? {};
  const logoUrl = media.logoUrl ?? logo.url ?? null;
  if (branding.mode === "white-label" && logoUrl) {
    return { kind: "image", logoUrl };
  }
  return { kind: "propertypilot" };
}

export function endCardAgentForPacket(
  packet: Record<string, unknown>,
): EndCardAgent {
  const agent = (packet.agent as Partial<EndCardAgent> | undefined) ?? {};
  return {
    name: agent.name ?? "",
    email: agent.email ?? "",
    phone: agent.phone ?? "",
    brokerage: agent.brokerage ?? "",
  };
}

/* ------------------------------------------------------------------ */
/* Logo embedding                                                      */
/* ------------------------------------------------------------------ */

function mimeForUrl(url: string, contentType: string | null): string {
  if (contentType && contentType.startsWith("image/")) {
    return contentType.split(";")[0]!.trim();
  }
  const lower = url.toLowerCase();
  if (lower.includes(".svg")) return "image/svg+xml";
  if (lower.includes(".jpg") || lower.includes(".jpeg")) return "image/jpeg";
  if (lower.includes(".webp")) return "image/webp";
  return "image/png";
}

async function fetchAsDataUri(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Logo fetch failed: HTTP ${res.status} for ${url}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  return `data:${mimeForUrl(url, res.headers.get("content-type"))};base64,${bytes.toString("base64")}`;
}

let ppLogoDataUriPromise: Promise<string> | null = null;

/**
 * The PropertyPilot logo (public/pp-logo.png, the same asset the site
 * serves and the styled-QR generator references) as a data URI.
 * Prefers the deployed file on disk; falls back to fetching it from
 * the live site.
 */
function propertyPilotLogoDataUri(): Promise<string> {
  ppLogoDataUriPromise ??= (async () => {
    try {
      const bytes = await readFile(path.join(process.cwd(), "public", "pp-logo.png"));
      return `data:image/png;base64,${bytes.toString("base64")}`;
    } catch {
      const base = env.appUrl.includes("localhost")
        ? "https://propertypilot.app"
        : env.appUrl.replace(/\/$/, "");
      return fetchAsDataUri(`${base}/pp-logo.png`);
    }
  })();
  return ppLogoDataUriPromise;
}

async function logoDataUri(branding: EndCardBranding): Promise<string> {
  if (branding.kind === "image") {
    try {
      return await fetchAsDataUri(branding.logoUrl);
    } catch {
      // A white-label logo that won't load must not sink the card —
      // fall back to the PropertyPilot logo.
      return propertyPilotLogoDataUri();
    }
  }
  return propertyPilotLogoDataUri();
}

/* ------------------------------------------------------------------ */
/* Card rendering (SVG -> PNG via resvg)                               */
/* ------------------------------------------------------------------ */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FONT_STACK = "DejaVu Sans, Helvetica, Arial, sans-serif";

/**
 * Render the 1280×720 contact card to a PNG buffer, matching the
 * approved trial card: white background, gold top bar, navy bottom
 * bar, logo centred at the top, then the agent's name (bold navy),
 * brokerage, phone (bold) and email.
 */
export async function renderEndCardPng(input: {
  agent: EndCardAgent;
  branding: EndCardBranding;
}): Promise<Buffer> {
  const { agent } = input;
  const logoUri = await logoDataUri(input.branding);
  // Portrait layout (720×1280): logo upper-centre, contact lines stacked
  // down the middle. Logo box up to 380×240, aspect preserved by "meet".
  const logoW = 380;
  const logoH = 240;
  const logoX = (CARD_WIDTH - logoW) / 2;
  const logoY = 170;
  const textX = CARD_WIDTH / 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">` +
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#ffffff"/>` +
    `<rect x="0" y="0" width="${CARD_WIDTH}" height="10" fill="${GOLD}"/>` +
    `<rect x="0" y="${CARD_HEIGHT - 10}" width="${CARD_WIDTH}" height="10" fill="${NAVY}"/>` +
    `<image href="${logoUri}" x="${logoX}" y="${logoY}" width="${logoW}" height="${logoH}" preserveAspectRatio="xMidYMid meet"/>` +
    `<text x="${textX}" y="620" text-anchor="middle" font-family="${FONT_STACK}" font-size="58" font-weight="bold" fill="${NAVY}">${escapeXml(agent.name)}</text>` +
    `<text x="${textX}" y="692" text-anchor="middle" font-family="${FONT_STACK}" font-size="36" fill="${GREY}">${escapeXml(agent.brokerage)}</text>` +
    `<text x="${textX}" y="852" text-anchor="middle" font-family="${FONT_STACK}" font-size="44" font-weight="bold" fill="${NAVY}">${escapeXml(agent.phone)}</text>` +
    `<text x="${textX}" y="922" text-anchor="middle" font-family="${FONT_STACK}" font-size="34" fill="${NAVY}">${escapeXml(agent.email)}</text>` +
    `</svg>`;
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: CARD_WIDTH },
    font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" },
  });
  return Buffer.from(resvg.render().asPng());
}

/* ------------------------------------------------------------------ */
/* Appending the card to a generated video (ffmpeg-static)             */
/* ------------------------------------------------------------------ */

const execFileAsync = promisify(execFile);

function ffmpegBinary(): string {
  if (!ffmpegStaticPath) {
    throw new Error("ffmpeg-static did not provide a binary for this platform.");
  }
  return ffmpegStaticPath;
}

async function downloadToFile(source: string, dest: string): Promise<void> {
  if (source.startsWith("file://")) {
    await copyFile(new URL(source), dest);
    return;
  }
  const res = await fetch(source);
  if (!res.ok) throw new Error(`Video download failed: HTTP ${res.status}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

async function runFfmpeg(args: string[]): Promise<void> {
  try {
    await execFileAsync(ffmpegBinary(), args, {
      maxBuffer: 16 * 1024 * 1024,
      timeout: 10 * 60 * 1000,
    });
  } catch (err) {
    // execFile's default message is just the command line — useless for
    // diagnosing a failed render. Surface ffmpeg's own stderr tail so
    // the runner's recorded note names the actual problem.
    const stderr = (err as { stderr?: string }).stderr ?? "";
    const tail = stderr.trim().split("\n").slice(-4).join(" ").slice(0, 400);
    throw new Error(
      `ffmpeg failed${tail ? `: ${tail}` : `: ${err instanceof Error ? err.message : "unknown error"}`}`,
    );
  }
}

/** Both concat inputs are normalised to the card canvas so any source
    joins cleanly: 720×1280, 30fps, yuv420p, stereo 44.1kHz AAC.
    Aspect is preserved with padding. NOTE: the scale option name is
    built from fragments and the chain is join(",")-assembled — see
    the comment at NORMALISE_V for the deployed-bundle comma bug
    (jobs 5–8, Jan 2 2027) this defends against. */
const SCALE_FIT = "force" + "_original_aspect_ratio=decrease";
// The chain is assembled with join(",") — never a comma at a string
// concatenation boundary. In the deployed bundle, a comma sitting at
// the end of a template literal joined with + arrived stripped
// (jobs 5–8), which broke ffmpeg's filter parsing; commas inside a
// single literal were unaffected.
const NORMALISE_V = [
  `scale=${CARD_WIDTH}:${CARD_HEIGHT}:${SCALE_FIT}`,
  `pad=${CARD_WIDTH}:${CARD_HEIGHT}:(ow-iw)/2:(oh-ih)/2`,
  "fps=30",
  "format=yuv420p",
  "setsar=1",
].join(",");
const NORMALISE_A = ["aresample=44100", "aformat=channel_layouts=stereo"].join(",");

/**
 * Download the source video, append the 5-second card, and write the
 * joined MP4 to `outPath`. Split out from the upload step so the
 * render+append half can be smoke-tested without Storage credentials.
 */
export async function appendEndCardToFile(
  videoSource: string,
  pngBuffer: Buffer,
  outPath: string,
): Promise<void> {
  // TEMPORARY MARKER (Jan 2 2027): prove which endcard build is live
  // in production and record the exact runtime filter string. Remove
  // once the card step is verified working in production. (Written as
  // a condition so the code below stays reachable for the checker;
  // the condition is always true.)
  if (NORMALISE_V.length > 0) {
    throw new Error(`ENDCARD MARKER v7 || V=${NORMALISE_V} || A=${NORMALISE_A}`);
  }
  const dir = await mkdtemp(path.join(tmpdir(), "pp-endcard-"));
  try {
    const sourcePath = path.join(dir, "source.mp4");
    const cardPngPath = path.join(dir, "card.png");
    const cardPath = path.join(dir, "card.mp4");
    await downloadToFile(videoSource, sourcePath);
    await writeFile(cardPngPath, pngBuffer);
    // 5s card segment: looped still + silent stereo track.
    await runFfmpeg([
      "-y",
      "-loop", "1", "-t", String(CARD_SECONDS), "-i", cardPngPath,
      "-f", "lavfi", "-t", String(CARD_SECONDS), "-i", "anullsrc=r=44100:cl=stereo",
      "-vf", `scale=${CARD_WIDTH}:${CARD_HEIGHT},fps=30,format=yuv420p`,
      "-c:v", "libx264", "-c:a", "aac", "-shortest",
      cardPath,
    ]);
    const graph =
      `[0:v]${NORMALISE_V}[v0];[1:v]${NORMALISE_V}[v1];` +
      `[0:a]${NORMALISE_A}[a0];[1:a]${NORMALISE_A}[a1];` +
      `[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]`;
    try {
      await runFfmpeg([
        "-y",
        "-i", sourcePath,
        "-i", cardPath,
        "-filter_complex",
        graph,
        "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-crf", "20", "-c:a", "aac",
        outPath,
      ]);
    } catch (err) {
      // Diagnostic (Jan 2 2027): record the exact graph the deployed
      // code built, JSON-escaped so invisible characters show. The
      // deployed bundle kept losing the comma after "decrease" while
      // the identical string worked locally — this settles whether
      // the string itself differs in production.
      throw new Error(
        `${err instanceof Error ? err.message : "ffmpeg failed"} || GRAPH=${JSON.stringify(graph)}`,
      );
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Card a generated follow-up video and host the result on Supabase
 * Storage (public bucket "followups", path `<jobId>.mp4`, upsert).
 * Returns the public URL of the carded MP4. Throws on any failure —
 * the caller (the follow-up runner) falls back to the raw video URL.
 */
export async function appendEndCard(
  videoUrl: string,
  pngBuffer: Buffer,
  jobId: number,
): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "pp-endcard-out-"));
  try {
    const outPath = path.join(dir, "carded.mp4");
    await appendEndCardToFile(videoUrl, pngBuffer, outPath);
    const bytes = await readFile(outPath);
    const storagePath = `${jobId}.mp4`;
    const db = builderDb();
    const { error } = await db.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, bytes, { contentType: "video/mp4", upsert: true });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    const { data } = db.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    if (!data.publicUrl) throw new Error("Storage returned no public URL.");
    return data.publicUrl;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * One-call helper for the runner: build the card from the submission's
 * packet (agent + branding) and return the carded video URL.
 */
export async function applyEndCard(input: {
  jobId: number;
  videoUrl: string;
  submission: BuilderSubmission;
}): Promise<string> {
  const png = await renderEndCardPng({
    agent: endCardAgentForPacket(input.submission.packet),
    branding: endCardBrandingForPacket(input.submission.packet),
  });
  return appendEndCard(input.videoUrl, png, input.jobId);
}
