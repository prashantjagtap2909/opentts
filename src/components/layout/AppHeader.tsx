"use client";

import Link from "next/link";
import { AudioLines, Library, Mic2, Settings as SettingsIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppHeader({ active }: { active: "studio" | "voices" | "library" | "settings" }) {
  const linkCls = (key: string) =>
    cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors", active === key ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground");
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><AudioLines className="size-5" /></span>
          <span className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">OpenTTS</span>
            <span className="hidden text-[10px] text-muted-foreground sm:block">free · open source · no sign-up</span>
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-1" aria-label="Main">
          <Link href="/voices" prefetch={false} className={linkCls("voices")}><Mic2 className="size-4" /> <span className="hidden sm:inline">Voices</span></Link>
          <Link href="/library" prefetch={false} className={linkCls("library")}><Library className="size-4" /> <span className="hidden sm:inline">Library</span></Link>
          <Link href="/settings" prefetch={false} className={linkCls("settings")}><SettingsIcon className="size-4" /> <span className="hidden sm:inline">Settings</span></Link>
          <span className="ml-2 hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground lg:flex">100% in-browser</span>
        </nav>
      </div>
    </header>
  );
}
