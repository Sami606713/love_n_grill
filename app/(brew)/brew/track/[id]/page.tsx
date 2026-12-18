import type { Metadata } from "next";
import { TrackPage } from "@/components/pages/track-page";

export const metadata: Metadata = { title: "Track your order · Love n' Brew", robots: { index: false } };

export default function Page({ params }: PageProps<"/brew/track/[id]">) {
  return <TrackPage params={params} />;
}
