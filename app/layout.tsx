import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

// Display face for big section headers (the red bold-italic "Deep Dive"
// style). The body face, Helvetica Neue, is a system font declared as
// `--font-sans` in globals.css. These are the only two typefaces on the site.
const playfair = Playfair_Display({
  weight: ["700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Brown Music Review",
  description: "Brown Music Review",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variable must live on <html>, not <body>: globals.css reads
    // `var(--font-playfair)` inside `:root`, which resolves against <html>.
    // Defining it one level down leaves `--font-display` invalid and every
    // `font-display` element silently falls back to the body font.
    <html lang="en" className={playfair.variable}>
      <body className="antialiased bg-white text-black font-sans">
        <Navbar />
        {children}
        <Footer />
      </body>
    </html>
  );
}
