import type { ReactNode } from "react";

/**
 * A modern phone drawn in CSS: brushed-metal edge, thin black bezel,
 * Dynamic Island, side buttons, status bar and glass shine. No brand marks.
 */
export function PhoneFrame({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const btn =
    "absolute w-[3px] bg-gradient-to-b from-[#9a9ea3] via-[#5d6166] to-[#3a3d41] shadow-[0_0_1px_rgba(0,0,0,0.6)]";
  return (
    <div className={`relative ${className}`}>
      {/* Side buttons: action, volume up, volume down (left); side button and camera control (right). */}
      <span className={`${btn} -left-[2px] top-[17%] h-[5%] rounded-l-sm`} />
      <span className={`${btn} -left-[2px] top-[25%] h-[9%] rounded-l-sm`} />
      <span className={`${btn} -left-[2px] top-[36%] h-[9%] rounded-l-sm`} />
      <span className={`${btn} -right-[2px] top-[27%] h-[13%] rounded-r-sm`} />
      <span className={`${btn} -right-[2px] top-[58%] h-[7%] rounded-r-sm`} />

      {/* Metal band */}
      <div className="rounded-[3.2rem] bg-[linear-gradient(145deg,#c9ccd0_0%,#6f7378_18%,#2e3135_45%,#55595e_70%,#b8bbbf_100%)] p-[3px] shadow-[0_30px_50px_-28px_rgba(15,23,18,0.6),0_14px_24px_-14px_rgba(15,23,18,0.4)]">
        {/* Bezel */}
        <div className="rounded-[3.05rem] bg-[#0a0a0a] p-[7px] ring-1 ring-black/60">
          {/* Screen */}
          <div className="relative aspect-[9/19.5] overflow-hidden rounded-[2.6rem] bg-[#f4f3ee]">
            {/* Status bar */}
            <div className="absolute inset-x-0 top-0 z-20 flex h-[38px] items-center justify-between px-[20px] text-[10px] font-semibold text-[#0f1712]">
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <svg width="13" height="8" viewBox="0 0 16 10" aria-hidden="true">
                  <rect x="0" y="7" width="3" height="3" rx="0.7" fill="currentColor" />
                  <rect x="4.3" y="5" width="3" height="5" rx="0.7" fill="currentColor" />
                  <rect x="8.6" y="2.5" width="3" height="7.5" rx="0.7" fill="currentColor" />
                  <rect x="12.9" y="0" width="3" height="10" rx="0.7" fill="currentColor" />
                </svg>
                <svg width="12" height="9" viewBox="0 0 14 10" aria-hidden="true">
                  <path d="M7 9.6 4.9 7.4a3 3 0 0 1 4.2 0z" fill="currentColor" />
                  <path d="M2.8 5.3a6 6 0 0 1 8.4 0" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                  <path d="M.8 3.1a8.9 8.9 0 0 1 12.4 0" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                </svg>
                <svg width="20" height="9" viewBox="0 0 24 11" aria-hidden="true">
                  <rect x="0.5" y="0.5" width="20" height="10" rx="3" stroke="currentColor" strokeOpacity="0.4" fill="none" />
                  <rect x="2" y="2" width="14" height="7" rx="1.8" fill="currentColor" />
                  <rect x="21.5" y="3.5" width="1.6" height="4" rx="0.8" fill="currentColor" fillOpacity="0.4" />
                </svg>
              </span>
            </div>
            {/* Dynamic Island */}
            <div className="absolute left-1/2 top-[9px] z-30 flex h-[22px] w-[29%] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[7px]">
              <span className="h-[9px] w-[9px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b4a6b,#0b0f1a_70%)] ring-1 ring-white/5" />
            </div>

            <div className="relative h-full">{children}</div>

            {/* Home indicator */}
            <span className="absolute bottom-[6px] left-1/2 z-20 h-[4px] w-[34%] -translate-x-1/2 rounded-full bg-[#0f1712]/80" />
            {/* Glass shine */}
            <span className="pointer-events-none absolute inset-0 z-40 rounded-[2.6rem] bg-[linear-gradient(118deg,rgba(255,255,255,0.35)_0%,rgba(255,255,255,0.08)_28%,transparent_42%)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
