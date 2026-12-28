"use client";

import { useEffect, useState } from "react";
import { NojavanSig } from "./NojavanSig";

export function BootVeil() {
  const [gone, setGone] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const warm = (() => {
      try { return sessionStorage.getItem("valiasr.booted") === "1"; } catch { return false; }
    })();
    try { sessionStorage.setItem("valiasr.booted", "1"); } catch {}

    const t1 = window.setTimeout(() => setGone(true), warm ? 120 : 850);
    const t2 = window.setTimeout(() => setRemoved(true), warm ? 420 : 1250);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (removed) return null;

  return (
    <div className={`boot${gone ? " gone" : ""}`} id="boot" aria-hidden="true">
      <div className="boot-stack">
        <div className="val-boot-logo">
          <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
          <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
        </div>
        <NojavanSig compact />
      </div>
    </div>
  );
}
