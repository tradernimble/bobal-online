import type { Metadata } from "next";
import "@bobal/shared/brand.css";
import "./globals.css";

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
    <html lang="en">
      <body className="bg-bobal-cream font-dm text-bobal-ink antialiased">
        <a className="skip-link" href="#main-content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
