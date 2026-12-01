import { Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { ContactForm } from "@/components/contact-form";
import { COMPANY, CONTACT_SUBJECTS } from "@/lib/contact-rules";

export const metadata = { title: "Contact | TCL" };

type Search = { subject?: string | string[]; position?: string | string[] };
const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Contact({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  // /contact?subject=Careers&position=… (from the Careers page) opens the form already filled in.
  const subject = CONTACT_SUBJECTS.find((s) => s === first(params.subject));
  const position = first(params.position).trim().slice(0, 120);
  const message = position ? `Hello, I would like to apply for the position of ${position}.` : undefined;

  const items = [
    { Icon: MapPin, label: "Address", grad: "from-[#FF4F8B] to-[#FF9A3D]", content: <address className="text-sm not-italic leading-6 text-slate-600">{COMPANY.addressLines.map((l) => <span key={l} className="block">{l}</span>)}</address> },
    { Icon: Mail, label: "Email", grad: "from-[#2F5BFF] to-[#22D3EE]", content: <a className="break-all text-sm text-brand hover:underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> },
    { Icon: Phone, label: "Phone", grad: "from-[#12B886] to-[#22D3EE]", content: <a className="text-sm text-brand hover:underline" href={`tel:${COMPANY.phone}`}>{COMPANY.phone}</a> },
  ];

  return <main>
    <PageHero eyebrow="Contact" title="Let's start a" accent="conversation." copy="Have a question about Tropical Consulting Ltd? Reach out and our team will be happy to help." />
    <section className="container grid gap-5 py-8 lg:grid-cols-[1.15fr_.85fr]">
      <Reveal className="h-full"><div className="card h-full !rounded-[36px] p-6 sm:p-8 md:p-10">
        <h2 className="text-2xl font-bold md:text-3xl">Send us a message</h2>
        <p className="mt-3 mb-7 leading-7 text-slate-600">Fill in the form and we will reply by email. Fields marked * are required.</p>
        <ContactForm key={`${subject ?? ""}|${position}`} defaultSubject={subject} defaultMessage={message} />
      </div></Reveal>

      <div className="grid content-start gap-5">
        <Reveal delay={100}><div className="aurora rounded-[36px] p-8 md:p-10">
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"><MapPin size={14} />Mauritius</span>
          <h3 className="mt-5 text-3xl font-bold leading-tight">Local presence.<br />International connection.</h3>
        </div></Reveal>

        <Reveal delay={200}><div className="card !rounded-[36px] p-6 sm:p-8">
          <p className="mb-5 text-xs font-extrabold uppercase tracking-[.14em] text-violet">Company details</p>
          <ul className="grid gap-5">
            {items.map(({ Icon, label, grad, content }) => <li key={label} className="flex items-start gap-4">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white ${grad}`}><Icon size={20} /></span>
              <div className="min-w-0"><p className="font-bold">{label}</p>{content}</div>
            </li>)}
          </ul>
        </div></Reveal>
      </div>
    </section>
  </main>;
}
