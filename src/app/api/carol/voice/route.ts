import { NextResponse } from "next/server";
import OpenAI from "openai";

import { CAROL_GREETING, CAROL_SYSTEM_PROMPT } from "@/lib/carol/knowledge";
import { env } from "@/lib/env";

export const runtime = "nodejs";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const TTS_VOICE = "coral";

interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

function getOpenAIClient(): OpenAI | null {
  if (!env.openai.apiKey) return null;
  return new OpenAI({ apiKey: env.openai.apiKey });
}

async function speak(client: OpenAI, text: string): Promise<string> {
  const speech = await client.audio.speech.create({
    model: "gpt-4o-mini-tts",
    voice: TTS_VOICE,
    input: text,
    instructions:
      "Warm, friendly American female voice of a professional real-estate assistant. Natural, conversational pace — never rushed, never robotic.",
    response_format: "mp3",
  });
  const buffer = Buffer.from(await speech.arrayBuffer());
  return buffer.toString("base64");
}

export async function POST(request: Request) {
  try {
    const client = getOpenAIClient();
    if (!client) {
      return NextResponse.json(
        { data: null, error: "Carol's voice is not connected right now." },
        { status: 503 },
      );
    }

    const formData = await request.formData();

    // Greeting: Carol introduces herself, no question needed.
    if (String(formData.get("greeting") ?? "") === "true") {
      const audioBase64 = await speak(client, CAROL_GREETING);
      return NextResponse.json({
        data: { transcript: "", answer: CAROL_GREETING, audioBase64, audioMimeType: "audio/mpeg" },
        error: null,
      });
    }

    let message = String(formData.get("message") ?? "").trim();

    if (!message) {
      const audio = formData.get("audio");
      if (!(audio instanceof File)) {
        return NextResponse.json(
          { error: "audio file or message is required" },
          { status: 400 },
        );
      }
      if (audio.size > MAX_AUDIO_BYTES) {
        return NextResponse.json(
          { error: "That recording is too long — please keep questions under a minute." },
          { status: 413 },
        );
      }
      const transcription = await client.audio.transcriptions.create({
        file: audio,
        model: "gpt-4o-mini-transcribe",
      });
      message = transcription.text?.trim() ?? "";
    }

    if (!message) {
      return NextResponse.json(
        { error: "I couldn't hear that clearly — please try again." },
        { status: 400 },
      );
    }

    let history: HistoryTurn[] = [];
    try {
      const raw = String(formData.get("history") ?? "[]");
      const parsed = JSON.parse(raw) as HistoryTurn[];
      if (Array.isArray(parsed)) {
        history = parsed
          .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
          .slice(-6);
      }
    } catch {
      history = [];
    }

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 220,
      messages: [
        { role: "system", content: CAROL_SYSTEM_PROMPT },
        ...history,
        { role: "user", content: message },
      ],
    });

    const answer =
      completion.choices[0]?.message?.content?.trim() ||
      "I'm sorry, I don't have that detail. You can reach the team at hello@propertypilot.app.";

    const audioBase64 = await speak(client, answer);

    return NextResponse.json({
      data: { transcript: message, answer, audioBase64, audioMimeType: "audio/mpeg" },
      error: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Carol is unavailable right now";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
