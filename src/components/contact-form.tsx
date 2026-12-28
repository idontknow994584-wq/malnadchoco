"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        message: form.get("message"),
        company: form.get("company"),
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setState("error");
      setError(body?.error?.message ?? "Couldn't send your message. Please try again.");
      return;
    }
    setState("sent");
    e.currentTarget.reset();
  }

  if (state === "sent") {
    return (
      <p className="rounded-[var(--radius-brand)] bg-[var(--color-success)]/10 p-4 text-sm text-[var(--color-success)]">
        Thanks — we&apos;ve got your message and will get back to you soon.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label
          htmlFor="name"
          className="mb-1 block text-sm font-medium text-[var(--color-ink-text)]"
        >
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label
          htmlFor="email"
          className="mb-1 block text-sm font-medium text-[var(--color-ink-text)]"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label
          htmlFor="message"
          className="mb-1 block text-sm font-medium text-[var(--color-ink-text)]"
        >
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          required
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
      </div>
      <input
        name="company"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />
      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
      <Button type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
