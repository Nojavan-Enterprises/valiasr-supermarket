"use client";

import { useTiffany } from "@/context/TiffanyContext";

export function ToastDock() {
  const { toastMsg } = useTiffany();
  return (
    <div className="toast-dock" id="toastDock" aria-live="polite">
      {toastMsg && <div className="toast on">{toastMsg}</div>}
    </div>
  );
}
