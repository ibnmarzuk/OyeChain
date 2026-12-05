import type { ReactNode } from "react";

// Small line icons, 24px grid, inheriting the text colour.
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const Icon = {
  link: (
    <Svg>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </Svg>
  ),
  wallet: (
    <Svg>
      <path d="M3 7a2 2 0 0 1 2-2h12v4" />
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M16 13.5h2" />
    </Svg>
  ),
  check: (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </Svg>
  ),
  laptop: (
    <Svg>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <path d="M2 19h20" />
    </Svg>
  ),
  bag: (
    <Svg>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </Svg>
  ),
  mic: (
    <Svg>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </Svg>
  ),
  shield: (
    <Svg>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  ),
  search: (
    <Svg>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </Svg>
  ),
  lock: (
    <Svg>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </Svg>
  ),
  arrow: (
    <Svg>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  ),
};

// Small inline glyphs (tick, swap, plus...) used in place of text symbols.
function Glyph({
  size = 16,
  strokeWidth = 2.2,
  className,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

type GlyphProps = { size?: number; className?: string };

export const Mini = {
  tick: (p: GlyphProps) => (
    <Glyph {...p} strokeWidth={2.6}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Glyph>
  ),
  swap: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
    </Glyph>
  ),
  plus: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M12 5v14M5 12h14" />
    </Glyph>
  ),
  alert: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M12 7v6M12 17h.01" />
    </Glyph>
  ),
  arrowRight: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Glyph>
  ),
  arrowLeft: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Glyph>
  ),
  link: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </Glyph>
  ),
  shield: (p: GlyphProps) => (
    <Glyph {...p}>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </Glyph>
  ),
};
