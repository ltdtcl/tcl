"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const links = [["About", "/about"], ["What We Do", "/what-we-do"], ["Life at TCL", "/life-at-tcl"], ["Gallery", "/gallery"], ["Careers", "/careers"], ["Contact", "/contact"], ["Team Portal", "/portal"]];
const portalPaths = ["/portal", "/rooms", "/tickets", "/upload", "/hr"];
const isActive = (path: string, url: string) => url === "/portal" ? portalPaths.some((p) => path === p || path.startsWith(p + "/")) : path === url;

function SignOut({ className }: { className: string }) {
  return <form action="/auth/signout" method="post">
    <button type="submit" className={className}><LogOut size={16} />Log out</button>
  </form>;
}

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  // Public pages open on the coloured banner; the team portal and admin pages open on a light background.
  const onAurora = !(isActive(path, "/portal") || path.startsWith("/admin"));

  useEffect(() => { setOpen(false); }, [path]);

  // Display only: the real access checks stay on the server. Keeps the public pages static.
  useEffect(() => {
    const supabase = createClient();
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setSignedIn(Boolean(data.session)); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [path]);

  return <header className="relative z-50 mt-3">
    <div className="container relative">
      {/* Logo sits outside the white pill, top-left. Absolute so the header keeps its 56px height (the hero slides up behind it). */}
      <Link href="/" aria-label="Tropical Consulting, home" className="absolute left-0 top-0 flex w-[72px] flex-col items-center gap-0.5 text-center">
        <Image src="/tcl-logo.png" alt="" width={665} height={688} priority className="h-12 w-auto" />
        <span className={`text-[10px] font-extrabold leading-[1.1] ${onAurora ? "text-white [text-shadow:0_1px_3px_rgba(20,23,46,.4)]" : "text-ink"}`}>Tropical Consulting</span>
      </Link>
      <div className="ml-auto flex h-14 w-fit items-center gap-2 rounded-full border border-white/60 bg-white/90 pl-2 pr-2 lg:pl-3 shadow-[0_8px_30px_rgba(80,50,200,.14)] backdrop-blur">
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map(([label, url]) => <Link key={url} href={url} className={url === "/portal" ? "navlink portal" : "navlink"} aria-current={isActive(path, url) ? "page" : undefined}>{label}</Link>)}
          {signedIn && <SignOut className="btn btn-outline btn-sm ml-1" />}
        </nav>
        <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky text-brand lg:hidden">{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && <nav className="mt-9 grid max-h-[calc(100dvh-9rem)] gap-0.5 overflow-y-auto rounded-3xl border border-line bg-white p-3 lg:hidden">
        {links.map(([label, url]) => <Link key={url} href={url} aria-current={isActive(path, url) ? "page" : undefined} className="rounded-2xl px-4 py-3 text-lg font-semibold hover:bg-mist aria-[current=page]:bg-sky aria-[current=page]:text-brand">{label}</Link>)}
        {signedIn && <div className="mt-2 border-t border-line pt-3"><SignOut className="btn btn-outline w-full" /></div>}
      </nav>}
    </div>
  </header>;
}
