import { NextResponse } from "next/server";

import { CAROL_GREETING, CAROL_SYSTEM_PROMPT } from "@/lib/carol/knowledge";
import { env } from "@/lib/env";

export const runtime = "nodejs";

const MODEL = "gpt-realtime";
const VOICE = "coral";

/**
 * Mints a short-lived OpenAI Realtime client secret so the browser can open a
 * live WebRTC voice conversation with Carol. The real API key never leaves
 * the server. Carol listens continuously and answers as soon as the visitor
 * pauses — no record/stop button, like a phone call.
 */
export async function POST() {
  try {
    if (!env.openai.apiKey) {
      return NextResponse.json(
        { data: null, error: "Carol's voice is not connected right now." },
        { status: 503 },
      );
    }

    const instructions = `${CAROL_SYSTEM_PROMPT}\n\nOpening: when the conversation starts, greet the visitor first, warmly and briefly, with this line: "${CAROL_GREETING}"`;

    const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.openai.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session: {
          type: "realtime",
          model: MODEL,
          instructions,
          audio: {
            input: {
              transcription: { model: "gpt-4o-mini-transcribe" },
              turn_detection: {
                type: "server_vad",
                threshold: 0.5,
                prefix_padding_ms: 300,
                silence_duration_ms: 600,
                create_response: true,
                interrupt_response: true,
              },
            },
            output: { voice: VOICE },
          },
        },
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("Realtime client_secrets failed:", res.status, detail.slice(0, 300));
      return NextResponse.json(
        { data: null, error: "Carol could not connect just now — please try again." },
        { status: 502 },
      );
    }

    const data = (await res.json()) as { value?: string };
    if (!data.value) {
      return NextResponse.json(
        { data: null, error: "Carol could not connect just now — please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({ data: { value: data.value, model: MODEL }, error: null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Realtime session failed";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
