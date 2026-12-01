import Link from "next/link";
import { CalendarDays, LifeBuoy, Users, UsersRound, type LucideIcon } from "lucide-react";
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
    ...(viewer.canShare || viewer.canManageCareers ? [{ href: "/hr", title: "Human resources", copy: "Share team photos and publish the open positions on the Careers page.", Icon: UsersRound }] : []),
    ...(viewer.isAdmin ? [
      { href: "/admin/users", title: "Manage users", copy: "Create accounts and choose each person's role and department.", Icon: Users },
    ] : []),
  ];

  return <main className="min-h-[70vh] bg-mist py-12">
    <div className="container">
      <p className="eyebrow">TCL team portal · {ROLES[viewer.role]}</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">Hello, {viewer.name}.</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Everything you need day to day, in one place.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {tools.map(({ href, title, copy, Icon }, i) => <Link key={href} href={href} className={`block rounded-[32px] p-7 text-white transition duration-300 hover:-translate-y-1.5 ${["grad-blue", "grad-sun", "grad-mint", "grad-violet"][i % 4]}`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/50 bg-white/25"><Icon size={22} /></span>
          <h2 className="mt-5 text-xl font-bold">{title}</h2>
          <p className="mt-2 text-sm font-medium leading-6 text-white/95">{copy}</p>
        </Link>)}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/tickets" className="btn btn-outline btn-sm">{viewer.isIT ? "IT ticket queue" : "My tickets"}</Link>
      </div>
    </div>
  </main>;
}
