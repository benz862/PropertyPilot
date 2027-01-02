"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const inputClass = "h-12";

export function ProfileForm(props: {
  name: string;
  brokerage: string;
  phone: string;
  subdomain: string;
  email: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(props.name);
  const [brokerage, setBrokerage] = useState(props.brokerage);
  const [phone, setPhone] = useState(props.phone);
  const [subdomain, setSubdomain] = useState(props.subdomain);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setNote("");
    setError("");
    try {
      const res = await fetch("/api/builder/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "profile",
          name,
          brokerage,
          phone,
          personalSubdomain: subdomain,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "That didn't save.");
      setNote("Saved — your profile is up to date.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Your name</Label>
        <Input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Company / brokerage</Label>
        <Input className={inputClass} value={brokerage} onChange={(e) => setBrokerage(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Phone</Label>
        <Input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Your tour address</Label>
        <div className="flex items-center gap-2">
          <Input
            className={inputClass}
            value={subdomain}
            onChange={(e) => setSubdomain(e.target.value)}
          />
          <span className="shrink-0 text-sm text-muted-foreground">.propertypilot.app</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Your tours live under this address. Changing it moves your tour pages and sign links to the new address.
        </p>
      </div>
      <div className="space-y-2">
        <Label>Sign-in email</Label>
        <Input className={inputClass} value={props.email} disabled />
        <p className="text-xs text-muted-foreground">
          Your email is your sign-in — it isn&apos;t changed here.
        </p>
      </div>
      {note ? <p className="text-sm font-medium">{note}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button className="h-12 w-full sm:w-auto" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </div>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setNote("");
    setError("");
    try {
      const res = await fetch("/api/builder/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password",
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "That didn't save.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNote("Password changed — you're still signed in on this device.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Current password</Label>
        <Input
          className={inputClass}
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>New password (8+ characters)</Label>
        <Input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>Confirm new password</Label>
        <Input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </div>
      {note ? <p className="text-sm font-medium">{note}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button className="h-12 w-full sm:w-auto" disabled={busy} onClick={save}>
        {busy ? "Changing…" : "Change password"}
      </Button>
    </div>
  );
}
