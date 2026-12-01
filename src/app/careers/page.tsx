import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";

export default function Careers() {
  return <main>
    <PageHero eyebrow="Careers at TCL" title="Your next opportunity starts with" accent="people." copy="Join a Mauritius-based team connected to an international group. Bring your perspective, develop your skills and help deliver great customer experiences.">
      <a className="btn btn-primary" href="mailto:careers@tropicalconsultingltd.com?subject=Career%20enquiry">Send a career enquiry</a>
    </PageHero>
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
