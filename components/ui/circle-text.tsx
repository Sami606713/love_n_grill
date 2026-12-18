import { useId } from "react";
import { cn } from "@/lib/utils";

/** Text running around a circle, slowly rotating. Decorative badge. */
export function CircleText({ text, className, children }: { text: string; className?: string; children?: React.ReactNode }) {
  const id = `ct${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div className={cn("relative grid place-items-center", className)}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full animate-spin-slow" aria-hidden>
        <defs>
          <path id={id} d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text className="fill-current text-[15px] font-bold uppercase tracking-[0.32em]">
          <textPath href={`#${id}`}>{text}</textPath>
        </text>
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
