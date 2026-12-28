"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PickupRedeemPanel } from "@/components/admin/pickup-redeem-panel";

interface OrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  orderStatus: string;
  pickupLocationName: string;
  pickupDate: string;
  pickupStart: string;
  pickupEnd: string;
  items: { name: string; variant: string; quantity: number }[];
  totalPaise: number;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options: { formats: string[] }) => {
      detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
    };
  }
}

export function ScanForm({ isOwner }: { isOwner: boolean }) {
  const [input, setInput] = useState("");
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Client-only feature detection without a hydration mismatch or a
  // post-mount setState-in-effect: the server snapshot is always false.
  const cameraSupported = useSyncExternalStore(
    () => () => {},
    () => "BarcodeDetector" in window,
    () => false,
  );

  async function lookup(value: string) {
    setError(null);
    const res = await fetch("/api/admin/pickup/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: value }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error?.message ?? "Order not found.");
      setOrder(null);
      return;
    }
    setOrder(body.order);
  }

  async function startCamera() {
    if (!window.BarcodeDetector) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
    setCameraActive(true);

    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    const tick = async () => {
      if (!videoRef.current || !streamRef.current) return;
      try {
        const results = await detector.detect(videoRef.current);
        if (results[0]) {
          stopCamera();
          setInput(results[0].rawValue);
          await lookup(results[0].rawValue);
          return;
        }
      } catch {
        // transient decode failure — keep scanning
      }
      if (streamRef.current) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  useEffect(() => () => stopCamera(), []);

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) void lookup(input.trim());
        }}
        className="flex gap-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Scan or paste QR link, or type order number"
          className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-4 py-3 text-sm"
        />
        <button
          type="submit"
          className="rounded-full bg-[var(--color-cocoa-dark)] px-6 py-3 text-sm font-semibold text-white"
        >
          Look up
        </button>
      </form>

      {cameraSupported && (
        <div>
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-5 py-2 text-sm font-medium text-[var(--color-cocoa-dark)]"
            >
              Scan with camera
            </button>
          ) : (
            <div className="space-y-2">
              <video
                ref={videoRef}
                className="w-full max-w-sm rounded-[var(--radius-brand)]"
                muted
              />
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-5 py-2 text-sm font-medium text-[var(--color-cocoa-dark)]"
              >
                Stop camera
              </button>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
      {order && (
        <PickupRedeemPanel
          order={order}
          isOwner={isOwner}
          onChanged={() => void lookup(order.orderNumber)}
        />
      )}
    </div>
  );
}
