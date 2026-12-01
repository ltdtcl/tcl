import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { CareerManager } from "@/components/career-manager";
import { CAREER_COLUMNS, type Career } from "@/lib/career-rules";

export const metadata = { title: "Job openings | TCL" };

export default async function ManageCareersPage() {
  const { supabase, viewer } = await requireViewer("/hr/careers");
  if (!viewer.canManageCareers) return <Restricted what="job openings" />;

  const { data } = await supabase.from("careers").select(CAREER_COLUMNS).order("created_at", { ascending: false });

  return <main className="min-h-screen bg-mist py-10">
    <div className="container max-w-3xl">
      <Link href="/hr" className="btn btn-outline btn-sm"><ArrowLeft size={14} />Human resources</Link>
      <p className="eyebrow mt-6">TCL team portal · Human resources</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">Job openings</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Add the positions available at TCL with their description. Open positions are shown on the public Careers page; close one to hide it without deleting it.</p>
      <CareerManager careers={(data ?? []) as Career[]} />
    </div>
  </main>;
}
