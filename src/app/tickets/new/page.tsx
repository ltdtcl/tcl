import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { TicketForm } from "@/components/ticket-form";

export const metadata = { title: "New IT ticket | TCL" };

export default async function NewTicket() {
  const { viewer } = await requireViewer("/tickets/new");
  return <main className="min-h-screen bg-[#F5F8FC] py-12">
    <div className="container max-w-2xl">
      <Link href="/tickets" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />All tickets</Link>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Contact the IT department</h1>
      <p className="mb-8 mt-3 text-slate-600">Describe your issue or request. You will be able to follow the progress and reply to the IT team on the ticket page.</p>
      <TicketForm defaultDepartment={viewer.department} />
    </div>
  </main>;
}
