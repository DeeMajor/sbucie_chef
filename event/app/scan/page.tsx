"use client";

import { useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";

type Result =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "ok"; name: string }
  | { kind: "already"; name: string; used_at: string }
  | { kind: "not_found" }
  | { kind: "unauthorized" }
  | { kind: "error"; msg: string };

const READER_ID = "qr-reader";

export default function ScanPage() {
  const [passcode, setPasscode] = useState("");
  const [staff, setStaff] = useState("");
  const [authed, setAuthed] = useState(false);
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lockRef = useRef(false);

  useEffect(() => {
    const stored = sessionStorage.getItem("scan_passcode");
    const storedStaff = sessionStorage.getItem("scan_staff") ?? "";
    setStaff(storedStaff);
    if (stored) {
      setPasscode(stored);
      setAuthed(true);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      const scanner = new Html5Qrcode(READER_ID);
      scannerRef.current = scanner;
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decoded) => {
            if (lockRef.current) return;
            lockRef.current = true;
            setResult({ kind: "scanning" });
            try {
              const r = await fetch("/bloom-evolve/api/checkin", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ token: decoded, passcode, staff }),
              });
              const j = await r.json();
              if (r.ok && j.ok) {
                setResult({ kind: "ok", name: j.name });
              } else if (j.reason === "already_used") {
                setResult({ kind: "already", name: j.name, used_at: j.used_at });
              } else if (j.reason === "not_found") {
                setResult({ kind: "not_found" });
              } else if (j.reason === "unauthorized") {
                setResult({ kind: "unauthorized" });
                setAuthed(false);
                sessionStorage.removeItem("scan_passcode");
              } else {
                setResult({ kind: "error", msg: j.reason ?? "unknown" });
              }
            } catch (e) {
              setResult({ kind: "error", msg: String(e) });
            } finally {
              setTimeout(() => {
                lockRef.current = false;
                setResult({ kind: "idle" });
              }, 2000);
            }
          },
          () => {},
        );
      } catch (e) {
        setResult({ kind: "error", msg: `Camera: ${String(e)}` });
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      if (s) {
        s.stop().catch(() => {}).finally(() => s.clear());
      }
    };
  }, [authed, passcode, staff]);

  if (!authed) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6 bg-ink text-white">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sessionStorage.setItem("scan_passcode", passcode);
            sessionStorage.setItem("scan_staff", staff);
            setAuthed(true);
            setResult({ kind: "idle" });
          }}
          className="w-full max-w-sm space-y-4"
        >
          <h1 className="font-display text-3xl text-center">Door scanner</h1>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Passcode"
            required
            className="w-full rounded-xl bg-white/10 border border-white/20 px-4 py-3 outline-none focus:border-rose"
          />
          <input
            type="text"
            value={staff}
            onChange={(e) => setStaff(e.target.value)}
            placeholder="Your name (optional)"
            className="w-full rounded-xl bg-white/10 border border-white/20 px-4 py-3 outline-none focus:border-rose"
          />
          <button
            type="submit"
            className="w-full rounded-full bg-rose-deep py-3 font-medium hover:bg-rose"
          >
            Start scanning
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center bg-ink text-white px-4 py-6">
      <h1 className="font-display text-2xl mb-1">Bloom & Evolve · check-in</h1>
      <p className="text-white/60 text-xs mb-4">Staff: {staff || "—"}</p>

      <div id={READER_ID} className="w-full max-w-md aspect-square rounded-2xl overflow-hidden bg-black" />

      <ResultBanner result={result} />

      <button
        onClick={() => {
          sessionStorage.removeItem("scan_passcode");
          setAuthed(false);
        }}
        className="mt-6 text-white/40 text-xs underline"
      >
        Sign out
      </button>
    </main>
  );
}

function ResultBanner({ result }: { result: Result }) {
  const base = "mt-6 w-full max-w-md rounded-2xl px-6 py-5 text-center font-medium";
  switch (result.kind) {
    case "idle":
      return <div className={`${base} bg-white/5 text-white/60`}>Ready — scan a ticket QR.</div>;
    case "scanning":
      return <div className={`${base} bg-white/10 text-white/80`}>Checking…</div>;
    case "ok":
      return (
        <div className={`${base} bg-emerald-600 text-white`}>
          ✓ Welcome, {result.name}
        </div>
      );
    case "already":
      return (
        <div className={`${base} bg-amber-600 text-white`}>
          Already used · {result.name} · {new Date(result.used_at).toLocaleTimeString("en-ZA")}
        </div>
      );
    case "not_found":
      return <div className={`${base} bg-red-700 text-white`}>Unknown ticket</div>;
    case "unauthorized":
      return <div className={`${base} bg-red-700 text-white`}>Wrong passcode — sign in again</div>;
    case "error":
      return <div className={`${base} bg-red-800 text-white`}>{result.msg}</div>;
  }
}
