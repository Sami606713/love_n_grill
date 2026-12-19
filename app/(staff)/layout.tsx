import { Toaster } from "@/components/admin/toaster";
import { ThemeSync } from "@/components/staff/theme";
import { STAFF_THEME_SCRIPT } from "@/lib/staff-theme";

/** Staff screens: black & white dashboard theme (light / dark / system), no customer header/footer. */
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-brand="staff" className="flex min-h-svh flex-1 flex-col">
      <script dangerouslySetInnerHTML={{ __html: STAFF_THEME_SCRIPT }} />
      <ThemeSync />
      {children}
      <Toaster />
    </div>
  );
}
