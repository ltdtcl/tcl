import Link from "next/link";

export function Restricted({ what }: { what: string }) {
  return <main className="container min-h-[60vh] py-20">
    <h1 className="text-3xl font-bold">Access restricted</h1>
    <p className="mt-3 max-w-xl text-slate-600">Your account does not have access to {what}. If you think this is a mistake, contact an administrator.</p>
    <Link href="/portal" className="btn btn-primary mt-6">Back to the team portal</Link>
  </main>;
}
