import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div data-brand="grill" className="flex flex-1 flex-col items-center justify-center px-5 py-32 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 text-giant">Fell off the grill.</h1>
      <p className="mt-4 text-muted">The page you are looking for doesn&apos;t exist.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className={buttonStyles()}>Love n&apos; Grill</Link>
        <Link href="/brew" className={buttonStyles({ variant: "outline" })}>Love n&apos; Brew</Link>
      </div>
    </div>
  );
}
