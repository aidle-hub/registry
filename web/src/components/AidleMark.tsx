import { useId } from "react";

const FULL_CAT_HEAD =
  "M4.2 62 L13.4 17.6 C13.9 15.1 16.0 14.9 17.2 16.8 L24.9 29.5 C28.2 28.4 35.8 28.4 39.1 29.5 L46.8 16.8 C48.0 14.9 50.1 15.1 50.6 17.6 L59.8 62 Z";
const FULL_EYE_LEFT =
  "M16.1 46.6 L25.6 46.6 C26.6 46.6 27.1 47.2 26.8 48.2 C25.9 50.7 23.6 52.3 20.85 52.3 C18.1 52.3 15.8 50.7 14.9 48.2 C14.6 47.2 15.1 46.6 16.1 46.6 Z";
const FULL_EYE_RIGHT =
  "M38.4 46.6 L47.9 46.6 C48.9 46.6 49.4 47.2 49.1 48.2 C48.2 50.7 45.9 52.3 43.15 52.3 C40.4 52.3 38.1 50.7 37.2 48.2 C36.9 47.2 37.4 46.6 38.4 46.6 Z";

const SMALL_CAT_HEAD =
  "M3.6 62 L13.1 17.2 C13.7 14.6 15.9 14.4 17.2 16.4 L24.9 29.1 C28.2 28.0 35.8 28.0 39.1 29.1 L46.8 16.4 C48.1 14.4 50.3 14.6 50.9 17.2 L60.4 62 Z";
const SMALL_EYE_LEFT =
  "M14.7 45.2 L26.3 45.2 C27.4 45.2 28.0 46.0 27.6 47.2 C26.6 50.4 23.9 52.4 20.5 52.4 C17.1 52.4 14.4 50.4 13.4 47.2 C13.0 46.0 13.6 45.2 14.7 45.2 Z";
const SMALL_EYE_RIGHT =
  "M37.7 45.2 L49.3 45.2 C50.4 45.2 51.0 46.0 50.6 47.2 C49.6 50.4 46.9 52.4 43.5 52.4 C40.1 52.4 37.4 50.4 36.4 47.2 C36.0 46.0 36.6 45.2 37.7 45.2 Z";

interface AidleMarkProps {
  size?: number;
}

export function AidleMark({ size = 32 }: AidleMarkProps) {
  const uid = useId();
  const small = size < 48;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <clipPath id={`${uid}-clip`}>
          <rect x="2" y="2" width="60" height="60" rx="13.2" ry="13.2" />
        </clipPath>
        <linearGradient id={`${uid}-ice`} x1="0" y1="0" x2="0.18" y2="1">
          <stop offset="0%" stopColor="#f0f6ff" />
          <stop offset="52%" stopColor="#e0ebfc" />
          <stop offset="100%" stopColor="#cce0f8" />
        </linearGradient>
        <linearGradient id={`${uid}-cat`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#141c2f" />
          <stop offset="100%" stopColor="#0d1322" />
        </linearGradient>
        <linearGradient id={`${uid}-eye`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7ce4ff" />
          <stop offset="58%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="2" y="2" width="60" height="60" fill={`url(#${uid}-ice)`} />
        <path fill={`url(#${uid}-cat)`} d={small ? SMALL_CAT_HEAD : FULL_CAT_HEAD} />
        <path fill={`url(#${uid}-eye)`} d={small ? SMALL_EYE_LEFT : FULL_EYE_LEFT} />
        <path fill={`url(#${uid}-eye)`} d={small ? SMALL_EYE_RIGHT : FULL_EYE_RIGHT} />
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12.2"
          ry="12.2"
          fill="none"
          stroke={`url(#${uid}-rim)`}
          strokeWidth={small ? "1.6" : "1.4"}
        />
      </g>
      <rect
        x="2.4"
        y="2.4"
        width="59.2"
        height="59.2"
        rx="12.8"
        ry="12.8"
        fill="none"
        stroke="#8eaad0"
        strokeOpacity={small ? "0.58" : "0.45"}
        strokeWidth={small ? "1" : "0.8"}
      />
    </svg>
  );
}
