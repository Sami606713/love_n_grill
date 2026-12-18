import type { Metadata } from "next";
import { BrewHome } from "@/components/home/brew-home";

export const metadata: Metadata = {
  title: "Love n' Brew · Coffee, Bubble Tea & Waffles in Pandak, Haripur",
  description: "Lattes, iced coffee, bubble tea, ice-cream shakes, scoops and bubble waffles at Love n' Brew, Pandak.",
};

export default function Page() {
  return <BrewHome />;
}
