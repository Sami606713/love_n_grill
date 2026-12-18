import type { Metadata } from "next";
import { ContactPage } from "@/components/pages/contact-page";

export const metadata: Metadata = { title: "Visit Us · Love n' Brew" };

export default function Page() {
  return <ContactPage brand="brew" />;
}
