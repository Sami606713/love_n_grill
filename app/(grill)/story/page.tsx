import type { Metadata } from "next";
import { StoryPage } from "@/components/pages/story-page";

export const metadata: Metadata = { title: "Our Story · Love n' Grill" };

export default function Page() {
  return <StoryPage brand="grill" />;
}
