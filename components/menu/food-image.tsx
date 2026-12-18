import Image from "next/image";
import { cn } from "@/lib/utils";

/** Food photo with a branded fallback for items that don't have a photo yet. */
export function FoodImage({
  src,
  alt,
  sizes,
  priority,
  className,
  fallbackIcon,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  fallbackIcon?: string | null;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          "relative grid size-full place-items-center bg-[radial-gradient(circle_at_50%_60%,rgba(255,102,0,0.22),transparent_65%)]",
          className,
        )}
        role="img"
        aria-label={alt}
      >
        <span className="text-5xl opacity-80 grayscale-[30%]">{fallbackIcon ?? "🔥"}</span>
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} />;
}
