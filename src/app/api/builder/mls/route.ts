import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";

import { getCurrentAccount } from "@/lib/builder/auth";
import { extractMlsFacts } from "@/lib/builder/mls";

export const runtime = "nodejs";

/**
 * MLS PDF upload: extract the sheet's TEXT LAYER server-side
 * (pdf-parse — already a site dependency) and run it through the same
 * fact extraction the paste-in uses. This is text extraction, not
 * OCR: a scanned or photographed sheet has no text layer, and the
 * response says so plainly so the form can point the agent at
 * paste-in instead. Nothing is saved here — the extracted facts go
 * back to the form's review list, and only the agent's confirm
 * prefills the listing.
 */
export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new Error("Choose the MLS sheet PDF first.");
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("That PDF is over 10 MB — an MLS sheet is usually a page or two.");
    }
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      throw new Error("That file isn't a PDF. Upload the MLS sheet as a PDF, or paste the MLS text instead.");
    }
    const parser = new PDFParse({ data: new Uint8Array(await file.arrayBuffer()) });
    let text = "";
    try {
      const result = await parser.getText();
      text = (result.text ?? "").trim();
    } finally {
      await parser.destroy().catch(() => undefined);
    }
    if (text.replace(/\s/g, "").length < 40) {
      return NextResponse.json({
        ok: false,
        noTextLayer: true,
        error:
          "That PDF has no readable text in it — it looks like a scan or a photo of the sheet, and there is nothing to extract. Paste the MLS text instead and use Extract the facts.",
      });
    }
    return NextResponse.json({ ok: true, text, facts: extractMlsFacts(text) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That PDF couldn't be read." },
      { status: 400 },
    );
  }
}
