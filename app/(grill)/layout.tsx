import { BrandShell } from "@/components/site/brand-shell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <BrandShell brand="grill">{children}</BrandShell>;
}
