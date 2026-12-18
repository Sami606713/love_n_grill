import type { Metadata } from "next";
import { MenuPage } from "@/components/pages/menu-page";

export const metadata: Metadata = { title: "Menu · Love n' Brew" };

export default function Page() {
  return <MenuPage brand="brew" />;
}
