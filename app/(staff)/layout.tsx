import { Toaster } from "@/components/admin/toaster";

/** Staff screens: their own calm dashboard theme, no customer header/footer. */
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-brand="staff" className="flex min-h-svh flex-1 flex-col">
      {children}
      <Toaster />
    </div>
  );
}
