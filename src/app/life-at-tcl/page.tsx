import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";

const values = [
  ["Belonging", "We value a welcoming environment where people can contribute and feel part of a team.", "grad-blue"],
  ["Growth", "We encourage learning, curiosity and the confidence to take on new challenges.", "grad-mint"],
  ["Togetherness", "We make space to celebrate milestones, share experiences and build relationships.", "grad-sun"]
];

export default function Life() {
  return <main>
    <PageHero eyebrow="Life at TCL" title="A place to connect." accent="A team to grow with." copy="Our culture is shaped by the people around us: their ideas, their support for one another and the moments we create together.">
      <Link className="btn btn-primary" href="/gallery">See life in pictures</Link>
    </PageHero>
    <section className="container grid gap-4 py-8 md:grid-cols-3">
      {values.map(([t, c, bg], i) => <Reveal key={t} delay={i * 100} className="h-full"><div className={`flex h-full min-h-[240px] flex-col justify-end rounded-[36px] p-8 text-white ${bg}`}><h2 className="text-3xl font-bold">{t}</h2><p className="mt-3 font-medium leading-7 text-white/95">{c}</p></div></Reveal>)}
    </section>
  </main>;
}
