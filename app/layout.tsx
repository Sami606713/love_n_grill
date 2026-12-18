import type { Metadata, Viewport } from "next";
import { Anton, Bricolage_Grotesque, DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

// Love n' Grill
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

// Love n' Brew
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
});
const dmSans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://lovengrill.pk"),
  title: {
    default: "Love n' Grill · Pizza, Burgers & Grill in Pandak, Haripur",
    template: "%s",
  },
  description:
    "Pizzas, burgers, broast and deals forged in fire, plus coffee, bubble tea and waffles at Love n' Brew. Order online in Pandak and Haripur.",
  openGraph: {
    title: "Love n' Grill",
    description: "Pizzas, burgers, deals & more, forged in fire. Coffee & sweets at Love n' Brew.",
    images: ["/uploads/beef-pizza.jpg"],
    locale: "en_PK",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#0b0908" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${bricolage.variable} ${fraunces.variable} ${dmSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
