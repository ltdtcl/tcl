import Link from "next/link";
import { CalendarDays, Camera, Images, LifeBuoy, Users, type LucideIcon } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export const metadata = { title: "Team portal | TCL" };

type Tool = { href: string; title: string; copy: string; Icon: LucideIcon };

export default async function Portal() {
  const { viewer } = await requireViewer("/portal");

  // Each person only sees what their role allows.
  const tools: Tool[] = [
    ...(viewer.canBook ? [{ href: "/rooms", title: "Book the meeting room", copy: "See when the room is free and reserve a slot in a few clicks.", Icon: CalendarDays }] : []),
    { href: "/tickets/new", title: "Contact IT support", copy: "Report a problem or request equipment and follow the progress.", Icon: LifeBuoy },
    ...(viewer.canShare ? [{ href: "/upload", title: "Share team photos", copy: "Upload photos from events for the TCL gallery.", Icon: Camera }] : []),
    ...(viewer.isAdmin ? [
      { href: "/admin/users", title: "Manage users", copy: "Create accounts and choose each person's role and department.", Icon: Users },
      { href: "/admin", title: "Manage gallery", copy: "Edit events and remove photos from the TCL gallery.", Icon: Images },
    ] : []),
  ];

  return <main className="min-h-[70vh] bg-[#F5F8FC] py-12">
    <div className="container">
      <p className="eyebrow">TCL team portal · {ROLES[viewer.role]}</p>
      <h1 className="mt-3 text-4xl font-bold md:text-5xl">Hello, {viewer.name}.</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Everything you need day to day, in one place.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {tools.map(({ href, title, copy, Icon }) => <Link key={href} href={href} className="card block p-7 transition hover:border-brand">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky text-brand"><Icon size={22} /></span>
          <h2 className="mt-5 text-xl font-bold">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
        </Link>)}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/tickets" className="btn btn-outline btn-sm">{viewer.isIT ? "IT ticket queue" : "My tickets"}</Link>
        <form action="/auth/signout" method="post"><button className="btn btn-outline btn-sm">Sign out</button></form>
      </div>
    </div>
  </main>;
}
