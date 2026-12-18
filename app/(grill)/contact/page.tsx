import type { Metadata } from "next";
import { ContactPage } from "@/components/pages/contact-page";

export const metadata: Metadata = { title: "Visit Us · Love n' Grill" };

export default function Page() {
  return <ContactPage brand="grill" />;
}
