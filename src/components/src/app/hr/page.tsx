import Link from "next/link";
import { ArrowLeft, Briefcase, Camera, type LucideIcon } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";

export const metadata = { title: "Human resources | TCL" };

const tools: { href: string; title: string; copy: string; Icon: LucideIcon; grad: string }[] = [
  { href: "/upload", title: "Share team photos", copy: "Upload photos from events for the TCL gallery.", Icon: Camera, grad: "grad-sun" },
  { href: "/hr/careers", title: "Job openings", copy: "Add the positions available at TCL and their description. They appear on the Careers page.", Icon: Briefcase, grad: "grad-violet" },
];

export default async function HumanResources() {
  const { viewer } = await requireViewer("/hr");
  if (!viewer.canManageCareers && !viewer.canShare) return <Restricted what="Human resources" />;

  return <main className="min-h-[70vh] bg-mist py-12">
    <div className="container">
      <Link href="/portal" className="btn btn-outline btn-sm"><ArrowLeft size={14} />Team portal</Link>
      <p className="eyebrow mt-6">TCL team portal · Human resources</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">Human resources</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Tools for the HR team: photos for the gallery and the positions shown on the Careers page.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {tools.map(({ href, title, copy, Icon, grad }) => <Link key={href} href={href} className={`block rounded-[32px] p-7 text-white transition duration-300 hover:-translate-y-1.5 ${grad}`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/50 bg-white/25"><Icon size={22} /></span>
          <h2 className="mt-5 text-xl font-bold">{title}</h2>
          <p className="mt-2 text-sm font-medium leading-6 text-white/95">{copy}</p>
        </Link>)}
      </div>
    </div>
  </main>;
}
