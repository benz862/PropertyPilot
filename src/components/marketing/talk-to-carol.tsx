"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, PhoneOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

type Phase = "idle" | "connecting" | "live" | "speaking";

const SUGGESTIONS = [
  "What is PropertyPilot?",
  "How much does it cost for one listing?",
  "What if the AI is asked something it doesn't know?",
  "Tell me about the Lamplighter demo home",
  "Can you book a walkthrough?",
];

export function TalkToCarol() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingQuestionRef = useRef<string | null>(null);
  const greetedRef = useRef(false);

  useEffect(() => {
    return () => endCall();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function endCall() {
    dcRef.current?.close();
    dcRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioRef.current) {
      audioRef.current.srcObject = null;
      audioRef.current = null;
    }
    greetedRef.current = false;
    setPhase("idle");
  }

  function handleEvent(event: MessageEvent) {
    try {
      const data = JSON.parse(event.data as string) as {
        type: string;
        transcript?: string;
        error?: { message?: string };
      };
      if (data.type === "session.created" && !greetedRef.current) {
        greetedRef.current = true;
        // Carol greets first, like she does on the phone line.
        dcRef.current?.send(JSON.stringify({ type: "response.create" }));
        const pending = pendingQuestionRef.current;
        pendingQuestionRef.current = null;
        if (pending) {
          window.setTimeout(() => sendTextQuestion(pending), 4000);
        }
      }
      if (data.type === "conversation.item.input_audio_transcription.completed" && data.transcript) {
        const text = data.transcript.trim();
        if (text) setTurns((prev) => [...prev, { role: "user", content: text }]);
      }
      if (data.type === "response.output_audio_transcript.done" && data.transcript) {
        const text = data.transcript.trim();
        if (text) setTurns((prev) => [...prev, { role: "assistant", content: text }]);
      }
      if (data.type === "response.output_audio.delta") {
        setPhase("speaking");
      }
      if (data.type === "response.done") {
        setPhase((prev) => (prev === "speaking" ? "live" : prev));
      }
      if (data.type === "error") {
        setError(data.error?.message ?? "Something went wrong with the call.");
      }
    } catch {
      // Non-JSON events are ignored.
    }
  }

  function sendTextQuestion(question: string) {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== "open") return;
    dc.send(
      JSON.stringify({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: question }],
        },
      }),
    );
    dc.send(JSON.stringify({ type: "response.create" }));
    setTurns((prev) => [...prev, { role: "user", content: question }]);
  }

  async function startCall(firstQuestion?: string) {
    if (phase === "connecting" || phase === "live" || phase === "speaking") return;
    setError(null);
    setPhase("connecting");
    pendingQuestionRef.current = firstQuestion ?? null;

    try {
      const tokenRes = await fetch("/api/carol/realtime", { method: "POST" });
      const tokenJson = (await tokenRes.json()) as {
        data: { value: string; model: string } | null;
        error: string | null;
      };
      if (!tokenRes.ok || !tokenJson.data) {
        throw new Error(tokenJson.error ?? "Carol could not connect just now.");
      }
      const { value: ephemeralKey, model } = tokenJson.data;

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      const audioEl = new Audio();
      audioEl.autoplay = true;
      audioRef.current = audioEl;
      pc.ontrack = (e) => {
        audioEl.srcObject = e.streams[0] ?? null;
      };

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;
      dc.onmessage = handleEvent;
      dc.onopen = () => {
        setPhase("live");
      };
      dc.onclose = () => {
        if (pcRef.current) endCall();
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpRes = await fetch(`https://api.openai.com/v1/realtime/calls?model=${model}`, {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
      });
      if (!sdpRes.ok) {
        throw new Error("Carol could not connect just now — please try again.");
      }
      const answerSdp = await sdpRes.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    } catch (err) {
      endCall();
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setError(
          "Microphone access was blocked. Allow the microphone to talk to Carol, or tap a question below to hear her answer it.",
        );
      } else {
        setError(err instanceof Error ? err.message : "Carol could not connect — please try again.");
      }
    }
  }

  function askChip(question: string) {
    if (phase === "live" || phase === "speaking") {
      sendTextQuestion(question);
    } else if (phase === "idle") {
      void startCall(question);
    }
  }

  const live = phase === "live" || phase === "speaking";
  const statusText =
    phase === "connecting"
      ? "Connecting you to Carol…"
      : phase === "speaking"
        ? "Carol is speaking — you can interrupt her, just talk."
        : phase === "live"
          ? "You're live with Carol. Just talk — she answers when you pause."
          : "Tap Start and just talk. Carol listens and answers in real time — no buttons to stop.";

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="pt-6">
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            onClick={live ? endCall : () => void startCall()}
            disabled={phase === "connecting"}
            aria-label={live ? "End the conversation" : "Start talking to Carol"}
            className={`flex size-24 items-center justify-center rounded-full text-primary-foreground shadow-lg transition-transform hover:scale-105 disabled:opacity-60 ${
              live ? "bg-red-600" : "bg-primary"
            }`}
          >
            {phase === "connecting" ? (
              <Loader2 className="size-10 animate-spin" aria-hidden />
            ) : live ? (
              <PhoneOff className="size-9" aria-hidden />
            ) : (
              <Mic className="size-10" aria-hidden />
            )}
          </button>

          <p className="mt-3 text-sm font-semibold text-foreground">
            {live ? "End conversation" : phase === "connecting" ? "Connecting…" : "Start talking"}
          </p>

          <p className="mt-1 max-w-md text-sm text-muted-foreground" aria-live="polite">
            {statusText}
          </p>

          {error && (
            <p className="mt-3 max-w-md text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>

        {turns.length > 0 && (
          <div className="mx-auto mt-6 max-w-xl space-y-3 text-left">
            {turns.map((turn, i) => (
              <div
                key={i}
                className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  turn.role === "user"
                    ? "ml-8 bg-secondary text-foreground"
                    : "mr-8 bg-accent/15 text-foreground"
                }`}
              >
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {turn.role === "user" ? "You" : "Carol"}
                </span>
                {turn.content}
              </div>
            ))}
          </div>
        )}

        <div className="mt-6">
          <p className="text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Or tap a question and Carol will answer it live
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((q) => (
              <Button
                key={q}
                variant="outline"
                size="sm"
                onClick={() => askChip(q)}
                disabled={phase === "connecting"}
              >
                {q}
              </Button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          Carol is an AI assistant. She answers only from PropertyPilot's approved
          facts — if she doesn't know something, she'll say so. This is the same
          live voice buyers talk to inside a PropertyPilot tour.
        </p>
      </CardContent>
    </Card>
  );
}
