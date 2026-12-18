import type { Metadata } from "next";
import { GrillHome } from "@/components/home/grill-home";

export const metadata: Metadata = { title: "Love n' Grill · Pizza, Burgers & Grill in Pandak, Haripur" };

export default function Page() {
  return <GrillHome />;
}
