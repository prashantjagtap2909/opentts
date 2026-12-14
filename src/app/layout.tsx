import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://opentts.prashantjagtap06532.workers.dev/"),
  title: { default: "OpenTTS - Free Open-Source Text to Speech", template: "%s · OpenTTS" },
  description:
    "OpenTTS is a free, open-source text-to-speech studio that runs entirely in your browser. System voices instantly, neural Kokoro voices with downloadable WAV audio - no account, no server, no uploads.",
  applicationName: "OpenTTS",
  authors: [{ name: "OpenTTS contributors" }],
  keywords: ["text to speech", "tts", "open source", "speech synthesis", "voice reader", "kokoro"],
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg", apple: "/favicon.svg" },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "OpenTTS - Free Open-Source Text to Speech",
    description: "Turn text into speech entirely in your browser. System voices instantly, neural voices with downloadable audio.",
    type: "website",
    siteName: "OpenTTS",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen w-full bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
