"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { recordHitApi } from "@/lib/api";
import { TiffanyProvider, useTiffany } from "@/context/TiffanyContext";
import { BootVeil } from "./BootVeil";
import { ChatWidget } from "./ChatWidget";
import { DesktopNav } from "./DesktopNav";
import { LookViewer } from "./LookViewer";
import { SheetRoot } from "./SheetRoot";
import { TabBar } from "./TabBar";
import { ToastDock } from "./ToastDock";
import { TopBar } from "./TopBar";

function detectDevice(): string {
  if (typeof navigator === "undefined") return "Desktop";
  const ua = navigator.userAgent || "";
  const isMobile = /iPhone|Android.*Mobile|Mobile/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Mac OS X/i.test(ua)
        ? "macOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : "Other";
  const form = isTablet ? "Tablet" : isMobile ? "Mobile" : "Desktop";
  return `${form} · ${os}`;
}

function ShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { closeSheet } = useTiffany();
  const isAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    closeSheet();
    document.body.classList.remove("locked");
    if (!isAdmin) {
      const clean = pathname === "/" ? "home" : pathname.replace(/^\//, "").replace(/\//g, ":");
      recordHitApi(clean, detectDevice());
    }
  }, [pathname, isAdmin, closeSheet]);

  if (isAdmin) {
    return (
      <>
        {children}
        <SheetRoot />
        <ToastDock />
      </>
    );
  }

  return (
    <>
      <BootVeil />
      <DesktopNav />
      <TopBar />
      <main id="app" className="app" tabIndex={-1}>
        <div key={pathname} className="page-fade">
          {children}
        </div>
      </main>
      <TabBar />
      <ChatWidget />
      <LookViewer />
      <SheetRoot />
      <ToastDock />
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TiffanyProvider>
      <ShellInner>{children}</ShellInner>
    </TiffanyProvider>
  );
}
