import type { ReactNode } from "react";

// Our own game icons, drawn to sit beside the lucide ones: a 24x24 box with round lines.
const icon = (drawing: ReactNode) =>
  function Icon({ size = 24 }: { size?: number | string }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {drawing}
      </svg>
    );
  };

// The gallows with the whole stick figure.
export const HangmanIcon = icon(
  <>
    <path d="M1 22.5h8M4 22.5v-21h11.5V4" />
    <circle cx="15.5" cy="6.8" r="2.8" />
    <path d="M15.5 9.6v6.4M10.8 14l4.7-2.6 4.7 2.6M11.8 22l3.7-6 3.7 6" />
  </>,
);

// Three options with one picked.
export const ChoiceIcon = icon(
  <>
    <circle cx="4" cy="4" r="2" />
    <circle cx="4" cy="12" r="2" fill="currentColor" />
    <circle cx="4" cy="20" r="2" />
    <path d="M11 4h11M11 12h11M11 20h11" />
  </>,
);

// A sentence with an empty box where a word is missing.
export const BlankIcon = icon(
  <>
    <path d="M2 3.5h20M2 12h2.5M2 20.5h13" />
    <rect x="9" y="8.5" width="13" height="7" rx="1.5" />
  </>,
);
