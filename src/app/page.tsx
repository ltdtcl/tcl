import Link from "next/link";
import { ArrowRight, Globe2, Users2, Sparkles, Headphones, MapPin, Camera } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { getApprovedPhotos } from "@/lib/gallery";
import { services } from "@/lib/content";
import { getHomeHeroPhoto } from "@/lib/site-settings";

const why = [
  { icon: Globe2, label: "International perspective", grad: "from-[#2F5BFF] to-[#22D3EE]" },
  { icon: Users2, label: "People first", grad: "from-[#FF4F8B] to-[#FF9A3D]" },
  { icon: Sparkles, label: "Service excellence", grad: "from-[#7A3DFF] to-[#FF4F8B]" },
  { icon: Headphones, label: "Customer support, 24/7", grad: "from-[#12B886] to-[#22D3EE]" }
];
const tileBg = ["from-[#9DB6FF] to-[#C9B8FF]", "from-[#FFD0A8] to-[#FFB0CE]", "from-[#A8F0DC] to-[#9DE3FF]"];

export default async function Home() {
  const [banner, allPhotos] = await Promise.all([getHomeHeroPhoto(), getApprovedPhotos(5)]);
  // The banner photo is not repeated in the cards below.
  const photos = allPhotos.filter((p) => p.id !== banner?.id).slice(0, 4);
  // With a banner photo the right-hand photo card is not shown, so the strip below can use the first photos.
  const hero = photos[0];
  const strip = banner ? photos.slice(0, 3) : photos.slice(1, 4);
  return <main>
    {/* The hero slides up behind the floating header (header: mt-3 + h-14 = 68px). With a banner photo it keeps a 16:9 (1920 × 1080) ratio at every screen size, and grows only if the text needs more room. */}
    <section className={`aurora -mt-[68px] rounded-b-[48px] pb-20 pt-[68px] md:rounded-b-[64px] ${banner ? "flex aspect-video items-center" : ""}`}>
      {banner && <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={banner.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {/* Light tint, strongest behind the text on the left, so the photo itself stays sharp and visible. */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#2F5BFF]/70 via-[#7A3DFF]/30 to-transparent" />
      </>}
      <div className={`relative mx-auto grid w-full max-w-[1680px] items-center gap-10 px-6 sm:px-8 md:px-14 lg:grid-cols-2 lg:gap-14 ${banner ? "pt-4 md:pt-8" : "pt-12 md:pt-20"}`}>
        <div className="relative z-10">
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"><span className="h-2 w-2 rounded-full bg-[#5CFFB0]" />Tropical Consulting Ltd · Mauritius</span>
          <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl xl:text-[84px]">Customer support, <span className="text-[#FFE35C]">around the clock.</span></h1>
          <p className="mt-6 max-w-lg text-lg font-medium leading-8 text-white/90">We are a Mauritius-based team, part of an international group, delivering service excellence with people at the centre.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/what-we-do" className="btn bg-white !px-6 !py-3.5 text-ink shadow-[0_14px_34px_rgba(20,23,46,.3)]">What we do <ArrowRight size={16} /></Link>
            <Link href="/about" className="btn btn-glass !px-6 !py-3.5">About TCL</Link>
          </div>
        </div>
        {!banner && <div className="relative mx-auto w-full max-w-3xl pb-6 lg:absolute lg:right-14 lg:top-8 lg:mx-0 lg:w-[54%] lg:max-w-none xl:w-[60%] 2xl:w-[62%]">
          <div className="glass relative aspect-video overflow-hidden rounded-[44px]">
            {hero && hero.url ? <><img src={hero.url} alt={hero.caption || "TCL team"} className="h-full w-full object-cover" />{/* Soft blue fade on the left so the headline stays readable where it overlaps the photo. */}<div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-[#2F5BFF]/70 via-[#2F5BFF]/15 to-transparent lg:block" /></> : <div className="flex h-full w-full items-center justify-center gap-2 text-sm font-semibold text-white"><Camera size={18} />Team photo</div>}
          </div>
          <div className="animate-float absolute -left-1 bottom-0 rounded-xl bg-white px-2 py-1.5 text-ink shadow-[0_6px_14px_rgba(20,23,46,.3)] sm:-left-8 sm:rounded-[28px] sm:px-6 sm:py-4 sm:shadow-[0_18px_40px_rgba(20,23,46,.3)] lg:left-6"><p className="gradient-text font-display text-[13px] font-extrabold leading-tight tracking-tight sm:text-4xl">24/7</p><p className="text-[7px] font-semibold leading-tight text-slate-600 sm:mt-1 sm:text-xs">Customer support</p></div>
          <div className="glass absolute right-4 top-4 flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white sm:right-5 sm:top-5"><MapPin size={16} />Mauritius</div>
        </div>}
      </div>
    </section>

    <section className="container pt-20">
      <Reveal>
        <p className="text-xs font-extrabold uppercase tracking-[.14em] text-violet">What we do</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold leading-[1.05] md:text-5xl">Support that keeps people connected</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => <div key={s.title} className={`flex min-h-[270px] flex-col justify-between rounded-[32px] p-7 text-white transition-transform duration-300 hover:-translate-y-1.5 ${s.grad}`}><span className="flex h-14 w-14 items-center justify-center rounded-[20px] border border-white/50 bg-white/25"><s.icon size={26} /></span><div><h3 className="mt-8 text-2xl font-bold leading-tight">{s.title}</h3><p className="mt-2.5 text-[15px] font-medium leading-6 text-white/95">{s.short}</p></div></div>)}
        </div>
      </Reveal>
    </section>

    <section className="container grid gap-5 pt-24 md:grid-cols-2">
      <Reveal className="h-full"><div className="relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-[40px] bg-gradient-to-br from-[#14172E] to-[#2A2F7A] p-8 text-white md:p-11">
        <div aria-hidden className="absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-gradient-to-br from-[#FF4F8B] to-[#FF9A3D]" />
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#FFE35C]">About TCL</p>
          <h2 className="mt-4 max-w-md text-3xl font-bold leading-[1.05] md:text-5xl">International outlook. Mauritius presence.</h2>
          <p className="mt-5 max-w-md text-base leading-7 text-white/80">Part of an international group, our local team shares its standards, experience and ambition.</p>
        </div>
        <Link href="/about" className="relative inline-flex items-center gap-2 font-extrabold text-[#FFE35C]">Read our story <ArrowRight size={18} /></Link>
      </div></Reveal>
      <Reveal delay={100} className="h-full"><div className="card h-full p-8 md:p-10">
        <p className="text-xs font-extrabold uppercase tracking-[.14em] text-pink">Why TCL</p>
        <div className="mt-6 grid gap-4">
          {why.map((w) => <div key={w.label} className="flex items-center gap-4 text-lg font-bold"><span className={`flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br text-white ${w.grad}`}><w.icon size={22} /></span>{w.label}</div>)}
        </div>
      </div></Reveal>
    </section>

    <section className="container pt-24">
      <Reveal><div className="grid items-stretch gap-5 md:grid-cols-[1.1fr_repeat(3,1fr)]">
        <div className="flex flex-col justify-center gap-3.5">
          <p className="text-xs font-extrabold uppercase tracking-[.14em] text-sun">Life at TCL</p>
          <h2 className="text-3xl font-bold leading-[1.08]">Good people make great moments</h2>
          <Link href="/gallery" className="inline-flex items-center gap-2 text-sm font-extrabold text-brand">See the gallery <ArrowRight size={15} /></Link>
        </div>
        {[0, 1, 2].map((i) => <div key={i} className={`min-h-[190px] overflow-hidden rounded-[32px] bg-gradient-to-br md:min-h-[240px] ${tileBg[i]}`}>{strip[i] && strip[i].url ? <img src={strip[i].url} alt={strip[i].caption || "TCL moment"} className="h-full w-full object-cover" /> : null}</div>)}
      </div></Reveal>
    </section>

    <section className="container pt-24">
      <Reveal><div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[40px] bg-gradient-to-r from-[#2F5BFF] via-[#7A3DFF] to-[#FF4F8B] p-8 text-white md:flex-row md:items-center md:p-14">
        <div aria-hidden className="absolute -top-28 right-1/4 h-72 w-72 rounded-full bg-[#FF9A3D] opacity-70 blur-3xl" />
        <div className="relative"><h2 className="max-w-xl text-3xl font-bold leading-[1.03] md:text-5xl">Bring your energy. Build what’s next.</h2><p className="mt-3 font-medium text-white/90">Explore opportunities to grow with TCL.</p></div>
        <Link href="/careers" className="btn relative bg-white !px-7 !py-4 text-ink">Explore careers <ArrowRight size={16} /></Link>
      </div></Reveal>
    </section>
  </main>;
}
