import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";
import Navbar from "./components/nav/Navbar";
import { PageTransition } from "./components/PageTransition";
import { ReportsDataPrefetcher } from "./components/ReportsDataPrefetcher";
import { getSession } from "@/lib/session";
import { SessionProvider } from "./components/providers/SessionProvider";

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
  const cookieStore = await cookies();
  const currency = cookieStore.get("currency")?.value;
  const session = await getSession();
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
      <body className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable}`}>
        <SessionProvider initialUser={initialUser}>
          <ReportsDataPrefetcher />
          <Navbar currentCurrency={currency} />
          <PageTransition>{children}</PageTransition>
        </SessionProvider>
      </body>
    </html>
  );
}
