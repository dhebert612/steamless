import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import { getEffectiveCurrency } from "@/lib/currency-session";
import { getAllRates } from "@/lib/currency-rates";
import { getSession } from "@/lib/session";
import "./globals.css";
import Navbar from "./components/nav/Navbar";
import { PageTransition } from "./components/PageTransition";
import { CurrencyProvider } from "./components/CurrencyProvider";
import { ReportsDataPrefetcher } from "./components/ReportsDataPrefetcher";
import { SessionProvider } from "./components/providers/SessionProvider";
import { GeoLocationPopup } from "./components/GeoLocationPopup";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Steamless",
  description: "Steamless web app",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [currency, rates, session] = await Promise.all([
    getEffectiveCurrency(),
    getAllRates(),
    getSession(),
  ]);

  const initialUser = session.userId
    ? {
        userId: session.userId,
        steamId: session.steamId,
        username: session.username,
        avatar: session.avatar,
      }
    : null;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t=localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.setAttribute("data-theme",t||(d?"dark":"light"));})();`,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable}`}
        suppressHydrationWarning
      >
        <SessionProvider initialUser={initialUser}>
          <CurrencyProvider initialCurrency={currency} initialRates={rates}>
            <GeoLocationPopup />
            <ReportsDataPrefetcher />
            <Navbar currentCurrency={currency} />
            <PageTransition>{children}</PageTransition>
          </CurrencyProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
