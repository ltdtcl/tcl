import { Mail, MapPin } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { ContactForm } from "@/components/contact-form";

export default function Contact() {
  return <main>
    <PageHero eyebrow="Contact" title="Let's start a" accent="conversation." copy="Have a question about Tropical Consulting Ltd? Reach out and our team will be happy to help." />
    <section className="container grid gap-5 py-8 lg:grid-cols-[1.15fr_.85fr]">
      <Reveal className="h-full"><div className="card h-full !rounded-[36px] p-6 sm:p-8 md:p-10">
        <h2 className="text-2xl font-bold md:text-3xl">Send us a message</h2>
        <p className="mt-3 mb-7 leading-7 text-slate-600">Fill in the form and we will reply by email. Fields marked * are required.</p>
        <ContactForm />
      </div></Reveal>

      <div className="grid content-start gap-5">
        <Reveal delay={100}><div className="aurora rounded-[36px] p-8 md:p-10">
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"><MapPin size={14} />Mauritius</span>
          <h3 className="mt-5 text-3xl font-bold leading-tight">Local presence.<br />International connection.</h3>
          {/* TODO: TCL CONTENT — insert the verified office address here */}
        </div></Reveal>

        <Reveal delay={200}><div className="card !rounded-[36px] p-6 sm:p-8">
          <ul className="grid gap-5">
            <li className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2F5BFF] to-[#22D3EE] text-white"><Mail size={20} /></span>
              <div className="min-w-0"><p className="font-bold">Email</p><a className="break-all text-sm text-brand hover:underline" href="mailto:info@tropicalconsultingltd.com">info@tropicalconsultingltd.com</a></div>
            </li>
            {/* TODO: TCL CONTENT — add the official phone number and business hours */}
          </ul>
        </div></Reveal>
      </div>
    </section>
  </main>;
}
