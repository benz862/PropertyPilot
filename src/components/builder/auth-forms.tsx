"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

async function postAuth(
  body: Record<string, string>,
): Promise<{ ok: boolean; error?: string; isAdmin?: boolean }> {
  const res = await fetch("/api/builder/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { ok: boolean; error?: string; isAdmin?: boolean };
}

export function BuilderLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await postAuth({ action: "login", email, password });
    setBusy(false);
    if (result.ok) {
      // Role-based landing, and never a pricing or payment step: a
      // member with a paid pack goes straight to the dashboard where
      // their pack and slots are; admins go to the admin view.
      router.push(result.isAdmin ? "/builder/admin" : "/builder/dashboard");
      router.refresh();
    } else {
      setError(result.error ?? "Sign-in failed.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="h-12" />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={busy} className="h-12 w-full text-base">
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function BuilderRegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    brokerage: "",
    phone: "",
    personalSubdomain: "",
    kind: "agent",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    // The account stores a single name; first + last are captured
    // separately (the dashboard greets by first name) and stored
    // joined, exactly as the data model has always held them.
    // "Company" is the account's brokerage/company field.
    const result = await postAuth({
      action: "register",
      name: `${form.firstName} ${form.lastName}`.trim(),
      email: form.email,
      password: form.password,
      brokerage: form.brokerage,
      phone: form.phone,
      personalSubdomain: form.personalSubdomain,
      kind: form.kind,
    });
    setBusy(false);
    if (result.ok) {
      // Straight to the dashboard — no payment wall after sign-up.
      // Buying a pack is a deliberate action from the dashboard, and
      // members who already paid simply see their pack there.
      router.push("/builder/dashboard");
      router.refresh();
    } else {
      setError(result.error ?? "Registration failed.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" className="h-12" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" className="h-12" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password (8+ characters)</Label>
        <Input id="password" type="password" required minLength={8} value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="brokerage">Company</Label>
        <Input id="brokerage" value={form.brokerage} onChange={(e) => set("brokerage", e.target.value)} autoComplete="organization" className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="subdomain">Your tour address</Label>
        <div className="flex items-center gap-1">
          <Input
            id="subdomain"
            required
            value={form.personalSubdomain}
            onChange={(e) => set("personalSubdomain", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="yourname"
            className="h-12"
          />
          <span className="whitespace-nowrap text-sm text-muted-foreground">.propertypilot.app</span>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="kind">Account type</Label>
        <select
          id="kind"
          value={form.kind}
          onChange={(e) => set("kind", e.target.value)}
          className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="agent">Individual agent</option>
          <option value="brokerage">Brokerage (team seats)</option>
        </select>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={busy} className="h-12 w-full text-base">
        {busy ? "Creating your account…" : "Create account"}
      </Button>
    </form>
  );
}
