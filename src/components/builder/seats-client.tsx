"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddSeatForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/builder/seats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    setBusy(false);
    if (json.ok) {
      setForm({ name: "", email: "", password: "", phone: "" });
      router.refresh();
    } else {
      setError(json.error ?? "That seat wasn't added.");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label>Agent name</Label>
        <Input required className="h-12" value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
      <div className="space-y-2"><Label>Agent email (their sign-in)</Label>
        <Input required type="email" className="h-12" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
      <div className="space-y-2"><Label>Temporary password (8+ characters)</Label>
        <Input required type="text" minLength={8} className="h-12" value={form.password} onChange={(e) => set("password", e.target.value)} /></div>
      <div className="space-y-2"><Label>Phone</Label>
        <Input type="tel" className="h-12" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={busy} className="h-12 w-full">
        {busy ? "Adding…" : "Add seat"}
      </Button>
    </form>
  );
}
