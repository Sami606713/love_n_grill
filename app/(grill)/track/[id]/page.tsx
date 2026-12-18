import type { Metadata } from "next";
import { TrackPage } from "@/components/pages/track-page";

export const metadata: Metadata = { title: "Track your order · Love n' Grill", robots: { index: false } };

export default function Page({ params }: PageProps<"/track/[id]">) {
  return <TrackPage params={params} />;
}
