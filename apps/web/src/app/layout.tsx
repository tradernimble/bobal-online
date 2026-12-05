import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "@bobal/shared/brand.css";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins-face",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bobal — Click. Book. Done!",
  description: "Discover and book memorable experiences across Odisha.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="bg-bobal-cream font-dm text-bobal-ink antialiased">
        <a className="skip-link" href="#main-content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
