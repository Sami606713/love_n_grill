import type { Metadata } from "next";
import { CheckoutPage } from "@/components/pages/checkout-page";

export const metadata: Metadata = { title: "Checkout · Love n' Brew", robots: { index: false } };

export default function Page() {
  return <CheckoutPage brand="brew" />;
}
