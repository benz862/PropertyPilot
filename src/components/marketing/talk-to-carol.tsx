"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

type Phase = "idle" | "recording" | "thinking" | "speaking";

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
  const [greeted, setGreeted] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
    };
  }, []);

  function playAudio(base64: string, mimeType: string) {
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    audioRef.current = audio;
    setPhase("speaking");
    audio.onended = () => setPhase("idle");
    audio.onerror = () => setPhase("idle");
    void audio.play().catch(() => setPhase("idle"));
  }

  async function sendForm(form: FormData) {
    setPhase("thinking");
    setError(null);
    const res = await fetch("/api/carol/voice", { method: "POST", body: form });
    const json = (await res.json()) as {
      data: { transcript: string; answer: string; audioBase64: string; audioMimeType: string } | null;
      error: string | null;
    };
    if (!res.ok || !json.data) {
      setPhase("idle");
      setError(json.error ?? "Carol is unavailable right now — please try again.");
      return null;
    }
    return json.data;
  }

  async function playGreeting() {
    if (phase !== "idle") return;
    try {
      const form = new FormData();
      form.set("greeting", "true");
      const data = await sendForm(form);
      if (!data) return;
      setGreeted(true);
      setTurns((prev) => [...prev, { role: "assistant", content: data.answer }]);
      playAudio(data.audioBase64, data.audioMimeType);
    } catch {
      setPhase("idle");
      setError("Carol could not connect — please try again.");
    }
  }

  async function askText(question: string) {
    if (phase !== "idle") return;
    try {
      const form = new FormData();
      form.set("message", question);
      form.set("history", JSON.stringify(turnsRef.current.slice(-6)));
      const data = await sendForm(form);
      if (!data) return;
      setTurns((prev) => [
        ...prev,
        { role: "user", content: question },
        { role: "assistant", content: data.answer },
      ]);
      playAudio(data.audioBase64, data.audioMimeType);
    } catch {
      setPhase("idle");
      setError("Carol could not connect — please try again.");
    }
  }

  async function startRecording() {
    if (phase !== "idle") return;
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void sendRecording(recorder.mimeType || "audio/webm");
      };
      recorderRef.current = recorder;
      recorder.start();
      setPhase("recording");
    } catch {
      setError("Microphone access was blocked. Allow the microphone to talk to Carol, or tap a question below.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function sendRecording(mimeType: string) {
    try {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const form = new FormData();
      form.set("audio", blob, "question.webm");
      form.set("history", JSON.stringify(turnsRef.current.slice(-6)));
      const data = await sendForm(form);
      if (!data) return;
      setTurns((prev) => [
        ...prev,
        { role: "user", content: data.transcript },
        { role: "assistant", content: data.answer },
      ]);
      playAudio(data.audioBase64, data.audioMimeType);
    } catch {
      setPhase("idle");
      setError("Carol could not connect — please try again.");
    }
  }

  const statusText =
    phase === "recording"
      ? "Listening… tap stop when you're done."
      : phase === "thinking"
        ? "Carol is thinking…"
        : phase === "speaking"
          ? "Carol is speaking…"
          : "Tap the microphone and ask Carol a question.";

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="pt-6">
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            onClick={phase === "recording" ? stopRecording : startRecording}
            disabled={phase === "thinking" || phase === "speaking"}
            aria-label={phase === "recording" ? "Stop recording" : "Start talking to Carol"}
            className={`flex size-24 items-center justify-center rounded-full text-primary-foreground shadow-lg transition-transform hover:scale-105 disabled:opacity-60 ${
              phase === "recording" ? "animate-pulse bg-red-600" : "bg-primary"
            }`}
          >
            {phase === "thinking" ? (
              <Loader2 className="size-10 animate-spin" aria-hidden />
            ) : phase === "recording" ? (
              <Square className="size-9" aria-hidden />
            ) : (
              <Mic className="size-10" aria-hidden />
            )}
          </button>

          <p className="mt-4 text-sm font-medium text-foreground" aria-live="polite">
            {statusText}
          </p>

          {!greeted && (
            <Button variant="outline" size="sm" className="mt-3" onClick={playGreeting} disabled={phase !== "idle"}>
              <Volume2 className="mr-2 size-4" aria-hidden />
              Hear Carol introduce herself
            </Button>
          )}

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
            Or tap a question
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((q) => (
              <Button key={q} variant="outline" size="sm" onClick={() => askText(q)} disabled={phase !== "idle"}>
                {q}
              </Button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          Carol is an AI assistant. She answers only from PropertyPilot's approved
          facts — if she doesn't know something, she'll say so. This demo is a
          short taste; on a listing, buyers talk to the guide the same way.
        </p>
      </CardContent>
    </Card>
  );
}
