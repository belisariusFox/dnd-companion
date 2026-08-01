import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Literata } from "next/font/google";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { currentMember } from "@/lib/data";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scheda — D&D 5.5e",
  description: "Schede personaggio e strumenti da tavolo per D&D 5.5e (2024).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4efe3",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // La barra deve sapere a che tavolo sei e se sei il DM. `currentMember` è
  // memoizzata per richiesta: le pagine che la chiamano a loro volta non pagano
  // una seconda query, e senza sessione (accesso) non parte nemmeno la prima.
  const member = await currentMember();

  return (
    <html lang="it" className={`${bricolage.variable} ${literata.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Nav alTavolo={Boolean(member?.campaign_id)} isDm={member?.role === "dm"} />
        {children}
        <Footer />
      </body>
    </html>
  );
}
