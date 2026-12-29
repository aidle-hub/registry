import { useId } from "react";
import type { RegistryPlugin } from "@/data/mockRegistry";

interface WidgetAppIconProps {
  kind: RegistryPlugin["previewKind"];
  size?: number;
}

/**
 * macOS App Store 风格超椭圆应用图标（带玻璃顶缘高光与专属图形语言）
 */
export function WidgetAppIcon({ kind, size = 48 }: WidgetAppIconProps) {
  const uid = useId();

  const palettes: Record<
    RegistryPlugin["previewKind"],
    { bg1: string; bg2: string; glow: string }
  > = {
    ashare: { bg1: "#1c1329", bg2: "#0d1324", glow: "#fb7185" },
    countdown: { bg1: "#0c223d", bg2: "#081426", glow: "#38bdf8" },
    quickchat: { bg1: "#1f1542", bg2: "#10122b", glow: "#a78bfa" },
    syspulse: { bg1: "#0c2824", bg2: "#09181c", glow: "#34d399" },
    token: { bg1: "#291b0f", bg2: "#151218", glow: "#fbbf24" },
    weather: { bg1: "#112b4f", bg2: "#1d4ed8", glow: "#7dd3fc" },
  };

  const p = palettes[kind];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <defs>
        <clipPath id={`${uid}-sq`}>
          <rect x="2" y="2" width="60" height="60" rx="14.5" ry="14.5" />
        </clipPath>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
        <radialGradient id={`${uid}-gl`} cx="28%" cy="22%" r="72%">
          <stop offset="0%" stopColor={p.glow} stopOpacity="0.46" />
          <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.58" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${uid}-sq)`}>
        <rect x="2" y="2" width="60" height="60" fill={`url(#${uid}-bg)`} />
        <rect x="2" y="2" width="60" height="60" fill={`url(#${uid}-gl)`} />

        {kind === "ashare" && (
          <g>
            <path
              d="M11 44 L22 36 L31 40 L43 24 L53 20 L53 50 L11 50 Z"
              fill="#fb7185"
              fillOpacity="0.22"
            />
            <path
              d="M11 44 L22 36 L31 40 L43 24 L53 20"
              fill="none"
              stroke="#fda4af"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="53" cy="20" r="3.4" fill="#fff1f2" />
            <rect x="12" y="14" width="18" height="4" rx="2" fill="#ffffff" fillOpacity="0.42" />
          </g>
        )}

        {kind === "countdown" && (
          <g>
            <circle
              cx="32"
              cy="33"
              r="17"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.16"
              strokeWidth="3.2"
            />
            <path
              d="M32 16 A17 17 0 1 1 17.5 42"
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M32 23 L32 33 L39 36.5"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {kind === "quickchat" && (
          <g>
            <rect
              x="12"
              y="18"
              width="40"
              height="26"
              rx="10"
              fill="#ffffff"
              fillOpacity="0.14"
              stroke="#ddd6fe"
              strokeOpacity="0.42"
              strokeWidth="1.4"
            />
            <circle cx="24" cy="31" r="2.6" fill="#e9d5ff" />
            <circle cx="32" cy="31" r="2.6" fill="#c4b5fd" />
            <circle cx="40" cy="31" r="2.6" fill="#93c5fd" />
            <path d="M22 44 L17 50 L27 44 Z" fill="#ffffff" fillOpacity="0.2" />
          </g>
        )}

        {kind === "syspulse" && (
          <g>
            <path
              d="M11 34 L20 34 L25 20 L33 44 L39 27 L44 34 L53 34"
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="14" y="47" width="36" height="4" rx="2" fill="#ffffff" fillOpacity="0.18" />
            <rect x="14" y="47" width="22" height="4" rx="2" fill="#34d399" />
          </g>
        )}

        {kind === "token" && (
          <g>
            <rect
              x="13"
              y="16"
              width="38"
              height="32"
              rx="8"
              fill="#ffffff"
              fillOpacity="0.11"
              stroke="#fde68a"
              strokeOpacity="0.35"
              strokeWidth="1.4"
            />
            <rect x="19" y="34" width="6" height="9" rx="2" fill="#fcd34d" fillOpacity="0.65" />
            <rect x="29" y="27" width="6" height="16" rx="2" fill="#fbbf24" />
            <rect x="39" y="22" width="6" height="21" rx="2" fill="#34d399" />
          </g>
        )}

        {kind === "weather" && (
          <g>
            <circle cx="39" cy="23" r="8" fill="#fde047" />
            <path
              d="M19 44 H43 A8 8 0 0 0 43 28 A11 11 0 0 0 22 30 A7 7 0 0 0 19 44 Z"
              fill="#ffffff"
              fillOpacity="0.92"
            />
          </g>
        )}

        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="13.5"
          ry="13.5"
          fill="none"
          stroke={`url(#${uid}-rim)`}
          strokeWidth="1.4"
        />
      </g>
    </svg>
  );
}
