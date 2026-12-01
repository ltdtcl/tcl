import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { Briefcase, MapPin } from "lucide-react";
import { getOpenCareers } from "@/lib/careers";

export default async function Careers() {
  const openings = await getOpenCareers();
  return <main>
    <PageHero eyebrow="Careers at TCL" title="Your next opportunity starts with" accent="people." copy="Join a Mauritius-based team connected to an international group. Bring your perspective, develop your skills and help deliver great customer experiences.">
      <a className="btn btn-primary" href="mailto:careers@tropicalconsultingltd.com?subject=Career%20enquiry">Send a career enquiry</a>
    </PageHero>
    {openings.length > 0 && <section className="container pt-10" aria-label="Open positions">
      <p className="text-xs font-extrabold uppercase tracking-[.14em] text-violet">Open positions</p>
      <h2 className="mt-3 text-3xl font-bold md:text-5xl">Join the team</h2>
      <ul className="mt-8 grid gap-5 md:grid-cols-2">
        {openings.map((c) => <li key={c.id}><Reveal className="h-full"><article className="card flex h-full flex-col !rounded-[32px] p-7 md:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2F5BFF] to-[#7A3DFF] text-white"><Briefcase size={22} /></span>
          <h3 className="mt-5 break-words text-2xl font-bold leading-tight">{c.title}</h3>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
            {c.department && <span className="badge bg-sky text-brand">{c.department}</span>}
            {c.employment_type && <span className="badge bg-mist text-slate-600">{c.employment_type}</span>}
            {c.location && <span className="inline-flex items-center gap-1 text-slate-500"><MapPin size={13} />{c.location}</span>}
          </p>
          <p className="mt-4 flex-1 whitespace-pre-line break-words leading-7 text-slate-600">{c.description}</p>
          <a className="btn btn-primary mt-6 self-start" href={`mailto:careers@tropicalconsultingltd.com?subject=${encodeURIComponent(`Application: ${c.title}`)}`}>Apply</a>
        </article></Reveal></li>)}
      </ul>
    </section>}
    <section className="container py-8">
      <Reveal><div className="relative overflow-hidden rounded-[40px] bg-gradient-to-r from-[#2F5BFF] via-[#7A3DFF] to-[#FF4F8B] p-8 text-white md:p-14"><div aria-hidden className="absolute -top-24 right-1/4 h-64 w-64 rounded-full bg-[#FF9A3D] opacity-70 blur-3xl" />
        <h2 className="relative text-3xl font-bold md:text-5xl">Interested in joining us?</h2>
        {/* TODO: TCL CONTENT — replace with the official recruitment application process before launch */}
        <p className="relative mt-4 max-w-2xl leading-7 text-white/90">Get in touch with our team to learn about opportunities and what it is like to work at TCL.</p>
        <Link className="btn relative mt-7 bg-white text-ink" href="/contact">Contact TCL</Link>
      </div></Reveal>
    </section>
  </main>;
}
