"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Schedule {
  id: string;
  weekday: number;
  opensAt: string;
  closesAt: string;
  slotMinutes: number;
  capacityPerSlot: number;
  isActive: boolean;
}
interface Blackout {
  id: string;
  date: string;
  reason: string | null;
}
interface Location {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  isActive: boolean;
  schedules: Schedule[];
  blackouts: Blackout[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function PickupSettingsManager({ locations }: { locations: Location[] }) {
  const router = useRouter();
  const [newLocation, setNewLocation] = useState({ name: "", address: "", phone: "" });
  const [error, setError] = useState<string | null>(null);

  async function post(url: string, body: unknown, method = "POST") {
    setError(null);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-8">
      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}

      <section className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Add a pickup location
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await post("/api/admin/pickup/locations", newLocation);
            if (ok) setNewLocation({ name: "", address: "", phone: "" });
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            required
            placeholder="Name"
            value={newLocation.name}
            onChange={(e) => setNewLocation((s) => ({ ...s, name: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Address"
            value={newLocation.address}
            onChange={(e) => setNewLocation((s) => ({ ...s, address: e.target.value }))}
            className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={newLocation.phone}
            onChange={(e) => setNewLocation((s) => ({ ...s, phone: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
          />
          <Button type="submit">Add location</Button>
        </form>
      </section>

      {locations.map((location) => (
        <LocationCard key={location.id} location={location} post={post} />
      ))}
    </div>
  );
}

function LocationCard({
  location,
  post,
}: {
  location: Location;
  post: (url: string, body: unknown, method?: string) => Promise<boolean>;
}) {
  const [newSchedule, setNewSchedule] = useState({
    weekday: 1,
    opensAt: "10:00",
    closesAt: "19:00",
    slotMinutes: 60,
    capacityPerSlot: 5,
  });
  const [newBlackout, setNewBlackout] = useState({ date: "", reason: "" });

  return (
    <section className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{location.name}</h2>
          <p className="text-sm text-[var(--color-ink-text)]/60">{location.address}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={location.isActive ? "success" : "neutral"}>
            {location.isActive ? "Active" : "Hidden"}
          </Badge>
          <button
            type="button"
            onClick={() =>
              void post(
                `/api/admin/pickup/locations/${location.id}`,
                { isActive: !location.isActive },
                "PATCH",
              )
            }
            className="text-xs underline underline-offset-4"
          >
            {location.isActive ? "Hide" : "Unhide"}
          </button>
        </div>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/50">
          Weekly schedule
        </h3>
        <ul className="mb-3 space-y-1 text-sm">
          {location.schedules.map((s) => (
            <li key={s.id} className="flex items-center gap-3">
              <span className="w-10">{WEEKDAYS[s.weekday]}</span>
              <span>
                {s.opensAt}–{s.closesAt}, {s.slotMinutes}min slots, capacity{" "}
                {s.capacityPerSlot}
              </span>
              <Badge tone={s.isActive ? "success" : "neutral"}>
                {s.isActive ? "On" : "Off"}
              </Badge>
              <button
                type="button"
                onClick={() =>
                  void post(
                    `/api/admin/pickup/schedules/${s.id}`,
                    { isActive: !s.isActive },
                    "PATCH",
                  )
                }
                className="text-xs underline underline-offset-4"
              >
                {s.isActive ? "Turn off" : "Turn on"}
              </button>
              <button
                type="button"
                onClick={() =>
                  void post(`/api/admin/pickup/schedules/${s.id}`, {}, "DELETE")
                }
                className="text-xs text-[var(--color-error)] underline underline-offset-4"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await post("/api/admin/pickup/schedules", {
              locationId: location.id,
              ...newSchedule,
            });
          }}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <select
            value={newSchedule.weekday}
            onChange={(e) =>
              setNewSchedule((s) => ({ ...s, weekday: Number(e.target.value) }))
            }
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
          >
            {WEEKDAYS.map((w, i) => (
              <option key={w} value={i}>
                {w}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={newSchedule.opensAt}
            onChange={(e) => setNewSchedule((s) => ({ ...s, opensAt: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
          />
          <input
            type="time"
            value={newSchedule.closesAt}
            onChange={(e) => setNewSchedule((s) => ({ ...s, closesAt: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
          />
          <input
            type="number"
            min={5}
            value={newSchedule.slotMinutes}
            onChange={(e) =>
              setNewSchedule((s) => ({ ...s, slotMinutes: Number(e.target.value) }))
            }
            className="w-20 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
            title="Slot length (minutes)"
          />
          <input
            type="number"
            min={1}
            value={newSchedule.capacityPerSlot}
            onChange={(e) =>
              setNewSchedule((s) => ({ ...s, capacityPerSlot: Number(e.target.value) }))
            }
            className="w-20 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
            title="Capacity per slot"
          />
          <Button type="submit" size="md" variant="secondary">
            Add rule
          </Button>
        </form>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/50">
          Blackout dates
        </h3>
        <ul className="mb-3 space-y-1 text-sm">
          {location.blackouts.map((b) => (
            <li key={b.id} className="flex items-center gap-3">
              <span>{b.date}</span>
              {b.reason && (
                <span className="text-[var(--color-ink-text)]/60">{b.reason}</span>
              )}
              <button
                type="button"
                onClick={() =>
                  void post(`/api/admin/pickup/blackouts/${b.id}`, {}, "DELETE")
                }
                className="text-xs text-[var(--color-error)] underline underline-offset-4"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await post("/api/admin/pickup/blackouts", {
              locationId: location.id,
              date: newBlackout.date,
              reason: newBlackout.reason || undefined,
            });
            if (ok) setNewBlackout({ date: "", reason: "" });
          }}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <input
            type="date"
            required
            value={newBlackout.date}
            onChange={(e) => setNewBlackout((s) => ({ ...s, date: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
          />
          <input
            placeholder="Reason (optional)"
            value={newBlackout.reason}
            onChange={(e) => setNewBlackout((s) => ({ ...s, reason: e.target.value }))}
            className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
          />
          <Button type="submit" size="md" variant="secondary">
            Add blackout
          </Button>
        </form>
      </div>
    </section>
  );
}
