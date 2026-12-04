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
      className={`rounded-2xl border border-neutral-800 bg-neutral-950 ${className}`}
    >
      {children}
    </section>
  );
}
