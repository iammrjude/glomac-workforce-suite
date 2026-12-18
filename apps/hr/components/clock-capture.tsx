// apps/hr/components/clock-capture.tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Camera, MapPin } from "lucide-react";

/**
 * Phone clock-in with the location check: asks the phone where it is, puts it in hidden fields, then sends the form.
 * Used only when the company has set branch locations and this person isn't allowed to clock in from anywhere.
 */
export function LocationSubmit({ children, className, pending = "Finding your location…" }: { children: ReactNode; className?: string; pending?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const { pending: sending } = useFormStatus();
  const ref = useRef<HTMLButtonElement>(null);
  const go = () => {
    const form = ref.current?.form;
    if (!form) return;
    if (!("geolocation" in navigator)) { setMsg("This phone can’t share its location. Clock in on the kiosk tablet, or ask HR."); return; }
    setBusy(true); setMsg("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const set = (n: string, v: number) => { (form.elements.namedItem(n) as HTMLInputElement).value = String(v); };
        set("lat", p.coords.latitude); set("lng", p.coords.longitude); set("acc", p.coords.accuracy);
        setBusy(false);
        form.requestSubmit();
      },
      (err) => {
        setBusy(false);
        setMsg(err.code === err.PERMISSION_DENIED ? "Location is turned off for this site. Allow location in your browser settings, then try again." : "We couldn’t find your location. Step near a window or outside, then try again.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  return (
    <>
      <input type="hidden" name="lat" /><input type="hidden" name="lng" /><input type="hidden" name="acc" />
      <button ref={ref} type="button" onClick={go} disabled={busy || sending} className={`btn bp ${className ?? ""}`}><MapPin size={18} aria-hidden />{busy ? pending : sending ? "Saving…" : children}</button>
      {msg ? <p role="alert" className="text-[13px] text-coral">{msg}</p> : null}
    </>
  );
}

/**
 * Kiosk photo check: shows the front camera and, when the PIN form is sent, takes a small photo (160 px wide JPEG)
 * into a hidden field. If the camera can't start, the form still works and the record is marked "No photo".
 */
export function KioskCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"starting" | "on" | "off">("starting");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    (navigator.mediaDevices ? navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } }, audio: false }) : Promise.reject(new Error("No camera")))
      .then((s) => { if (stopped) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; if (video.current) { video.current.srcObject = s; void video.current.play(); } setState("on"); })
      .catch(() => setState("off"));
    const form = field.current?.form;
    const snap = () => {
      const v = video.current;
      if (!v || !field.current || !v.videoWidth) return;
      const w = 160, h = Math.round((v.videoHeight / v.videoWidth) * w);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d")?.drawImage(v, 0, 0, w, h);
      field.current.value = c.toDataURL("image/jpeg", 0.6);
    };
    form?.addEventListener("submit", snap, true);
    return () => { stopped = true; form?.removeEventListener("submit", snap, true); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
      <input ref={field} type="hidden" name="photo" defaultValue="" />
      <video ref={video} muted playsInline className={`h-16 w-20 rounded-lg bg-[#dfe3e8] object-cover ${state === "on" ? "" : "hidden"}`} aria-hidden />
      {state !== "on" ? <span className="grid h-16 w-20 place-items-center rounded-lg bg-[#dfe3e8] text-muted"><Camera size={22} aria-hidden /></span> : null}
      <p className="text-[13px] text-muted"><b className="block text-ink">A photo is taken when you clock in or out.</b>Only HR and your manager can see it, and it’s deleted automatically.{state === "off" ? " (The camera isn’t available: you can still clock in.)" : ""}</p>
    </div>
  );
}

/** Settings → Company → Branch locations: fill a branch's latitude and longitude from where this device is now. */
export function UseMyLocation({ latName, lngName }: { latName: string; lngName: string }) {
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLButtonElement>(null);
  const go = () => {
    const form = ref.current?.form;
    if (!form || !("geolocation" in navigator)) { setMsg("This device can’t share its location."); return; }
    setMsg("Finding…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        (form.elements.namedItem(latName) as HTMLInputElement).value = p.coords.latitude.toFixed(6);
        (form.elements.namedItem(lngName) as HTMLInputElement).value = p.coords.longitude.toFixed(6);
        setMsg(`Done (accurate to about ${Math.round(p.coords.accuracy)} m). Save to keep it.`);
      },
      () => setMsg("Couldn’t get the location. Allow location for this site, or paste it from Google Maps."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  return (
    <span className="flex flex-col gap-1">
      <button ref={ref} type="button" onClick={go} className="btn bs h-10! text-[13px]!"><MapPin size={14} aria-hidden />Use my current location</button>
      {msg ? <span className="text-[12px] text-muted">{msg}</span> : null}
    </span>
  );
}
