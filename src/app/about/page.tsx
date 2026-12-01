import { Globe2, Users2, Sparkles, Headphones } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { SectionHeading } from "@/components/section-heading";
import { Reveal } from "@/components/reveal";

const values = [
  { icon: Globe2, t: "International perspective", c: "Part of an international group, connected by shared ambition and standards.", g: "grad-blue" },
  { icon: Users2, t: "People first", c: "Our people bring care, curiosity and commitment to every interaction.", g: "grad-sun" },
  { icon: Sparkles, t: "Service excellence", c: "A culture of learning, accountability and continuous improvement.", g: "grad-violet" },
  { icon: Headphones, t: "Customer support, 24/7", c: "Reliable, thoughtful support that keeps people connected whenever they need us.", g: "grad-mint" }
];

export default function About() {
  return <main>
    <PageHero eyebrow="About Tropical Consulting Ltd" title="International outlook." accent="Mauritius presence." copy="Tropical Consulting Ltd is based in Mauritius and forms part of an international group. Our work is grounded in people, reliable service and a commitment to doing things well." />
    <section className="container grid gap-4 py-8 md:grid-cols-2">
      <Reveal className="h-full"><div className="card h-full !rounded-[36px] p-8 md:p-10"><SectionHeading eyebrow="Who we are" title="Local talent. Shared ambition." copy="Being part of an international group connects our local team to a wider network, shared experience and common standards." /></div></Reveal>
      <Reveal delay={100} className="h-full"><div className="relative h-full overflow-hidden rounded-[36px] bg-gradient-to-br from-[#14172E] to-[#2A2F7A] p-8 text-white md:p-10"><div aria-hidden className="absolute -bottom-14 -right-14 h-52 w-52 rounded-full bg-gradient-to-br from-[#FF4F8B] to-[#FF9A3D]" /><h2 className="relative text-3xl font-bold">Our commitment</h2><p className="relative mt-4 max-w-md leading-7 text-white/80">We believe great service starts with people who feel supported, equipped and empowered to make a difference. We aim to create an environment where quality, collaboration and continuous learning can thrive.</p></div></Reveal>
    </section>
    <section className="container grid gap-4 pb-8 sm:grid-cols-2 lg:grid-cols-4">
      {values.map((v, i) => <Reveal key={v.t} delay={i * 80} className="h-full"><div className={`h-full rounded-[32px] p-7 text-white ${v.g}`}><span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/50 bg-white/25"><v.icon size={22} /></span><h3 className="mt-6 text-xl font-bold leading-tight">{v.t}</h3><p className="mt-2 text-sm font-medium leading-6 text-white/95">{v.c}</p></div></Reveal>)}
    </section>
  </main>;
}
