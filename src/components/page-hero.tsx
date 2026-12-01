import type { ReactNode } from "react";

/** Aurora banner shared by every public page. It slides up behind the floating header (68px = mt-3 + h-14). */
export function PageHero({ eyebrow, title, accent, copy, children }: { eyebrow: string; title: string; accent: string; copy: string; children?: ReactNode }) {
  return <section className="aurora -mt-[68px] rounded-b-[40px] pb-14 pt-[68px] md:rounded-b-[56px] md:pb-16">
    <div className="container pt-12 md:pt-16">
      <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"><span className="h-2 w-2 rounded-full bg-[#5CFFB0]" />{eyebrow}</span>
      <h1 className="mt-6 max-w-4xl text-4xl font-extrabold leading-[1.04] sm:text-5xl md:text-7xl">{title} <span className="text-[#FFE35C]">{accent}</span></h1>
      <p className="mt-5 max-w-2xl text-lg font-medium leading-8 text-white/90">{copy}</p>
      {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
    </div>
  </section>;
}
