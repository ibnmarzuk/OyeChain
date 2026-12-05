import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-black/5 bg-white shadow-[0_1px_2px_rgba(15,23,18,0.04)] ${className}`}
    >
      {children}
    </section>
  );
}
