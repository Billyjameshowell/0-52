import { SANDBOX } from "@/lib/clock";
import { serverNow } from "@/lib/serverClock";
import type { Metadata } from "next";
import Link from "next/link";
import PostForm from "@/components/PostForm";
import Wordmark from "@/components/Wordmark";
import { getServerUser } from "@/lib/auth";
import { getCurrentWeekET } from "@/lib/weekTime";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "0/52 — One photo per week",
    template: "%s — 0/52",
  },
  description: "Capture your year, one photo at a time. 52 weeks. 52 moments. No likes, no noise — just your visual journal.",
  metadataBase: new URL("https://oneper.fly.dev"),
  openGraph: {
    title: "0/52",
    description: "Capture your year, one photo at a time. 52 weeks. 52 moments.",
    url: "https://oneper.fly.dev",
    siteName: "0/52",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "0/52 — One photo per week",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "0/52 — One photo per week",
    description: "Capture your year, one photo at a time. 52 weeks. 52 moments.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

async function TopNav() {
  const SandboxControls = process.env.NODE_ENV === "development" && SANDBOX
    ? (await import("@/components/SandboxControls")).default
    : null;
  const now = await serverNow();
  const user = await getServerUser();
  const handle = user?.handle;
  const profile = handle ? `/u/${handle}` : "/login";

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-900 bg-white text-neutral-950">
      <div className="mx-auto flex h-[54px] max-w-5xl items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <Wordmark week={getCurrentWeekET(now)} />
          <nav className="hidden items-center gap-3 text-sm font-medium sm:flex">
            <Link className="py-2.5 hover:underline" href="/feed" prefetch>
              Feed
            </Link>
            <Link className="py-2.5 hover:underline" href={profile} prefetch>
              Profile
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-[3px] text-sm">
          {handle ? (
            <>
              <Link href={profile} prefetch className="btn-compact" title={`@${handle}`} aria-label="Your profile">
                <span className="px-1.5 py-1.5">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </span>
              </Link>
              <PostForm action="/api/auth/logout" submit={<span>Logout</span>} submitClassName="btn-compact" />
            </>
          ) : (
            <Link className="btn-compact" href="/login">
              <span>Login</span>
            </Link>
          )}
        </div>
      </div>
      {SandboxControls && <SandboxControls instant={now.toISOString()} />}
    </header>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-zinc-50 font-sans text-zinc-900 antialiased">
        <TopNav />
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
