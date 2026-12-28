import type { ReactNode } from "react";

export type IconName =
  | "home" | "hanger" | "bag" | "box" | "user" | "heart"
  | "chev" | "chevL" | "chevD" | "close" | "plus" | "minus"
  | "check" | "search" | "sliders" | "share" | "instagram"
  | "trash" | "ruler" | "truck" | "card" | "pin" | "sparkle"
  | "arrow" | "download" | "info" | "clock" | "contrast"
  | "globe" | "lock" | "phone" | "mail" | "doc" | "store"
  | "grid" | "users" | "chart" | "settings" | "logout" | "camera" | "pencil" | "refresh" | "external" | "film" | "key" | "star" | "starFill" | "tag" | "message" | "send" | "ticket" | "headset" | "image" | "menu";

function Svg({ size = 22, cls = "", children }: { size?: number; cls?: string; children: ReactNode }) {
  return (
    <svg
      className={`ico${cls ? " " + cls : ""}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function Icon({ name, size = 22, cls = "" }: { name: IconName; size?: number; cls?: string }) {
  switch (name) {
    case "home":
      return <Svg size={size} cls={cls}><path d="M4 10.6 12 4l8 6.6V19a1.4 1.4 0 0 1-1.4 1.4h-3.2v-5.6H8.6v5.6H5.4A1.4 1.4 0 0 1 4 19z" /></Svg>;
    case "hanger":
      return <Svg size={size} cls={cls}><path d="M12 8.4a2.2 2.2 0 1 1 2.2-2.2" /><path d="M12 8.4v2.2" /><path d="M12 10.6 4.3 16a1.5 1.5 0 0 0 .9 2.7h13.6a1.5 1.5 0 0 0 .9-2.7z" /></Svg>;
    case "bag":
      return <Svg size={size} cls={cls}><path d="M5.6 8h12.8l.9 11.1a1.4 1.4 0 0 1-1.4 1.5H6.1a1.4 1.4 0 0 1-1.4-1.5z" /><path d="M8.8 10.4V7.2a3.2 3.2 0 0 1 6.4 0v3.2" /></Svg>;
    case "box":
      return <Svg size={size} cls={cls}><path d="M3.8 8.2 12 4l8.2 4.2v7.6L12 20l-8.2-4.2z" /><path d="M3.8 8.2 12 12.4l8.2-4.2" /><path d="M12 12.4V20" /></Svg>;
    case "user":
      return <Svg size={size} cls={cls}><circle cx="12" cy="8.4" r="3.6" /><path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0" /></Svg>;
    case "users":
      return <Svg size={size} cls={cls}><circle cx="9" cy="8.4" r="3.2" /><path d="M3.6 19.6a6 6 0 0 1 10.8 0" /><circle cx="16.5" cy="9" r="2.5" /><path d="M15.8 14.2a5 5 0 0 1 4.6 5.4" /></Svg>;
    case "heart":
      return <Svg size={size} cls={cls}><path d="M12 20.2S3.8 15.4 3.8 9.9a4.4 4.4 0 0 1 8.2-2.2 4.4 4.4 0 0 1 8.2 2.2c0 5.5-8.2 10.3-8.2 10.3z" /></Svg>;
    case "chev":
      return <Svg size={size} cls={cls}><path d="M9 5l7 7-7 7" /></Svg>;
    case "chevL":
      return <Svg size={size} cls={cls}><path d="M15 5l-7 7 7 7" /></Svg>;
    case "chevD":
      return <Svg size={size} cls={cls}><path d="M5 9l7 7 7-7" /></Svg>;
    case "close":
      return <Svg size={size} cls={cls}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
    case "plus":
      return <Svg size={size} cls={cls}><path d="M12 5v14M5 12h14" /></Svg>;
    case "minus":
      return <Svg size={size} cls={cls}><path d="M5 12h14" /></Svg>;
    case "check":
      return <Svg size={size} cls={cls}><path d="M4.5 12.8 9.4 17.6 19.5 7" /></Svg>;
    case "search":
      return <Svg size={size} cls={cls}><circle cx="10.8" cy="10.8" r="6" /><path d="M15.2 15.2 20 20" /></Svg>;
    case "sliders":
      return <Svg size={size} cls={cls}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Svg>;
    case "share":
      return <Svg size={size} cls={cls}><path d="M12 15.4V4M8.4 7.6 12 4l3.6 3.6" /><path d="M5.6 12.8V19a1.4 1.4 0 0 0 1.4 1.4h10a1.4 1.4 0 0 0 1.4-1.4v-6.2" /></Svg>;
    case "instagram":
      return <Svg size={size} cls={cls}><rect x="4" y="4" width="16" height="16" rx="4.6" /><circle cx="12" cy="12" r="3.6" /><circle cx="17.1" cy="6.9" r="1" fill="currentColor" stroke="none" /></Svg>;
    case "trash":
      return <Svg size={size} cls={cls}><path d="M5.4 7h13.2M9.6 7V5.4A1.4 1.4 0 0 1 11 4h2a1.4 1.4 0 0 1 1.4 1.4V7" /><path d="M6.9 7l.8 12.2A1.4 1.4 0 0 0 9.1 20.5h5.8a1.4 1.4 0 0 0 1.4-1.3L17.1 7" /></Svg>;
    case "ruler":
      return <Svg size={size} cls={cls}><rect x="2.6" y="8.4" width="18.8" height="7.2" rx="1.4" /><path d="M7 8.4v3M11 8.4v4.4M15 8.4v3M19 8.4v4.4" /></Svg>;
    case "truck":
      return <Svg size={size} cls={cls}><path d="M2.8 6.8h10.4v10H2.8z" /><path d="M13.2 10.2h3.6l3.4 3.2v3.4h-7z" /><circle cx="7" cy="18.4" r="1.8" /><circle cx="17" cy="18.4" r="1.8" /></Svg>;
    case "card":
      return <Svg size={size} cls={cls}><rect x="3" y="6" width="18" height="12" rx="2.4" /><path d="M3 10.4h18" /></Svg>;
    case "pin":
      return <Svg size={size} cls={cls}><path d="M12 21s6.6-6 6.6-10.6a6.6 6.6 0 1 0-13.2 0C5.4 15 12 21 12 21z" /><circle cx="12" cy="10.2" r="2.4" /></Svg>;
    case "sparkle":
      return <Svg size={size} cls={cls}><path d="M12 3.6 13.9 9 19.4 11 13.9 13 12 18.4 10.1 13 4.6 11 10.1 9z" /></Svg>;
    case "arrow":
      return <Svg size={size} cls={cls}><path d="M4.6 12h14M13.6 7l5 5-5 5" /></Svg>;
    case "download":
      return <Svg size={size} cls={cls}><path d="M12 4v11M7.6 10.6 12 15l4.4-4.4" /><path d="M4.6 19.4h14.8" /></Svg>;
    case "clock":
      return <Svg size={size} cls={cls}><circle cx="12" cy="12" r="8.4" /><path d="M12 7.2V12l3.2 2" /></Svg>;
    case "contrast":
      return <Svg size={size} cls={cls}><circle cx="12" cy="12" r="8.4" /><path d="M12 3.6a8.4 8.4 0 0 0 0 16.8z" fill="currentColor" stroke="none" /></Svg>;
    case "globe":
      return <Svg size={size} cls={cls}><circle cx="12" cy="12" r="8.4" /><path d="M3.6 12h16.8" /><path d="M12 3.6c2.3 2.4 3.4 5.2 3.4 8.4s-1.1 6-3.4 8.4c-2.3-2.4-3.4-5.2-3.4-8.4s1.1-6 3.4-8.4z" /></Svg>;
    case "lock":
      return <Svg size={size} cls={cls}><rect x="5" y="10.4" width="14" height="9.6" rx="2.2" /><path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" /></Svg>;
    case "phone":
      return <Svg size={size} cls={cls}><path d="M6.6 4h2.6l1.4 3.8-1.9 1.3a10.6 10.6 0 0 0 6.2 6.2l1.3-1.9 3.8 1.4v2.6a1.8 1.8 0 0 1-1.8 1.8A14.2 14.2 0 0 1 4.8 5.8 1.8 1.8 0 0 1 6.6 4z" /></Svg>;
    case "mail":
      return <Svg size={size} cls={cls}><rect x="3.6" y="5.6" width="16.8" height="12.8" rx="2.2" /><path d="m4.4 7 7.6 5.6L19.6 7" /></Svg>;
    case "doc":
      return <Svg size={size} cls={cls}><path d="M7 3.6h6.8l4.2 4.2v11.2a1.4 1.4 0 0 1-1.4 1.4H7a1.4 1.4 0 0 1-1.4-1.4V5A1.4 1.4 0 0 1 7 3.6z" /><path d="M13.6 3.8v4.2h4.2M9 12.4h6M9 15.8h6" /></Svg>;
    case "store":
      return <Svg size={size} cls={cls}><path d="M4.4 9.4 5.8 4.6h12.4l1.4 4.8" /><path d="M4.4 9.4a2.6 2.6 0 0 0 5.1 0 2.6 2.6 0 0 0 5 0 2.6 2.6 0 0 0 5.1 0" /><path d="M5.6 11.6v7.8h12.8v-7.8M10 19.4v-4.6h4v4.6" /></Svg>;
    case "grid":
      return <Svg size={size} cls={cls}><rect x="4" y="4" width="6.8" height="6.8" rx="1.6" /><rect x="13.2" y="4" width="6.8" height="6.8" rx="1.6" /><rect x="4" y="13.2" width="6.8" height="6.8" rx="1.6" /><rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.6" /></Svg>;
    case "chart":
      return <Svg size={size} cls={cls}><path d="M4 19.5h16M7 16v-4M12 16V7M17 16v-7" /></Svg>;
    case "settings":
      return <Svg size={size} cls={cls}><circle cx="12" cy="12" r="3.2" /><path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" /></Svg>;
    case "logout":
      return <Svg size={size} cls={cls}><path d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5 5.5 12 10 7.5M5.5 12h10" /></Svg>;
    case "camera":
      return <Svg size={size} cls={cls}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" /><circle cx="12" cy="13" r="3.3" /></Svg>;
    case "pencil":
      return <Svg size={size} cls={cls}><path d="M4.5 19.5l.9-3.9L15.8 5.2a1.9 1.9 0 0 1 2.7 0l.3.3a1.9 1.9 0 0 1 0 2.7L8.4 18.6ZM13.8 7.2l3 3" /></Svg>;
    case "refresh":
      return <Svg size={size} cls={cls}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" /></Svg>;
    case "external":
      return <Svg size={size} cls={cls}><path d="M13.5 4.5h6v6M19.5 4.5 11 13M9 5.5H6.5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V15" /></Svg>;
    case "film":
      return <Svg size={size} cls={cls}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8.5 4v16M15.5 4v16M4 9.5h4.5M15.5 9.5H20M4 14.5h4.5M15.5 14.5H20" /></Svg>;
    case "key":
      return <Svg size={size} cls={cls}><circle cx="8.5" cy="15.5" r="3.5" /><path d="M11 13 19.5 4.5M16 8l2 2M18 6l2 2" /></Svg>;
    case "star":
      return <Svg size={size} cls={cls}><path d="m12 3.8 2.4 5 5.4.8-3.9 3.8.9 5.4L12 16.2l-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" /></Svg>;
    case "starFill":
      return <Svg size={size} cls={cls}><path d="m12 3.8 2.4 5 5.4.8-3.9 3.8.9 5.4L12 16.2l-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="currentColor" /></Svg>;
    case "tag":
      return <Svg size={size} cls={cls}><path d="M4.5 11.2V5.5a1 1 0 0 1 1-1h5.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-4.7 4.7a1.4 1.4 0 0 1-2 0Z" /><circle cx="8.8" cy="8.8" r="1.2" fill="currentColor" stroke="none" /></Svg>;
    case "message":
      return <Svg size={size} cls={cls}><path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4.5 3.5v-3.5H6.5a2 2 0 0 1-2-2Z" /></Svg>;
    case "send":
      return <Svg size={size} cls={cls}><path d="M20.2 3.8 10.6 13.4" /><path d="M20.2 3.8 13.8 20.2l-3.2-6.8-6.8-3.2Z" /></Svg>;
    case "ticket":
      return <Svg size={size} cls={cls}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h13A1.5 1.5 0 0 1 20 8.5V10a2 2 0 1 0 0 4v1.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 15.5V14a2 2 0 1 0 0-4Z" /><path d="M10 7v10" strokeDasharray="2 2.5" /></Svg>;
    case "headset":
      return <Svg size={size} cls={cls}><path d="M4.5 13v-1a7.5 7.5 0 0 1 15 0v1" /><rect x="3.5" y="12.5" width="3.5" height="5.5" rx="1.6" /><rect x="17" y="12.5" width="3.5" height="5.5" rx="1.6" /><path d="M18.5 18v1a2 2 0 0 1-2 2H13" /></Svg>;
    case "image":
      return <Svg size={size} cls={cls}><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.5" /><path d="m20.5 15.5-4.8-4.5-6.5 6.5" /><path d="m11 15.7-2.6-2.4-4.9 4.7" /></Svg>;
    case "menu":
      return <Svg size={size} cls={cls}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>;
    case "info":
    default:
      return <Svg size={size} cls={cls}><circle cx="12" cy="12" r="8.4" /><path d="M12 11v5.2M12 7.9v.2" /></Svg>;
  }
}
