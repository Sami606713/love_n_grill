import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/staff/sign-in-form";
import { ThemeSwitch } from "@/components/staff/theme";
import { getStaff } from "@/lib/auth";
import { homeFor } from "@/lib/permissions";

export const metadata: Metadata = { title: "Sign in · Love n' Grill", robots: { index: false } };

/** One sign-in page for every role. After signing in, each person lands on their own screens. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden lg:block">
        <Image src="/uploads/beef-pizza.jpg" alt="" fill priority sizes="55vw" className="object-cover grayscale" />
        <div className="absolute inset-0 bg-gradient-to-br from-black/90 via-black/70 to-black/40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-btn bg-white font-bold text-black">L</span>
            <span className="font-bold">Love n&apos; Grill · Love n&apos; Brew</span>
          </div>
          <div className="max-w-md">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/60">Staff workspace</p>
            <h2 className="mt-4 text-5xl leading-[1.05]">Every order, table and team member in one place.</h2>
            <ul className="mt-8 space-y-3 text-white/80">
              {["Live kitchen board with timers", "QR tables, Wi-Fi and printable stands", "Roles for admins, managers, chefs and waiters"].map((f) => (
                <li key={f} className="flex items-center gap-3">
                  <span className="grid size-5 place-items-center rounded-full bg-white/15 text-xs text-white">✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/50">G.T. Road, Pandak, Haripur</p>
        </div>
      </section>

      {/* Form */}
      <section className="relative flex items-center justify-center overflow-hidden px-5 py-16">
        <div className="absolute right-5 top-5 w-56">
          <ThemeSwitch />
        </div>
        <Suspense fallback={null}>
          <SignIn searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  // Already signed in? Go straight to your screens.
  const user = await getStaff();
  if (user) redirect(homeFor(user.role));
  const sp = await searchParams;
  return <SignInForm next={typeof sp.next === "string" ? sp.next : undefined} />;
}
