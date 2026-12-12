import { Film, ShieldCheck, Ticket } from 'lucide-react';
import type { ReactNode } from 'react';
import demoConcert1 from '../../assets/events/demo-concert-1.jpg';
import { BrandLogo } from '../branding/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#F7F6FC] px-3 py-6 text-[#171717] sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-stretch gap-6 sm:gap-8 lg:grid-cols-12">
        <aside
          aria-label="Platform highlights"
          className="order-2 flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white bg-gradient-to-br from-[#FFFFFF] via-[#F7F6FC] to-[#F1EBFF]/70 p-5 text-[#171717] shadow-sm sm:rounded-3xl sm:p-9 lg:order-1 lg:col-span-6"
        >
          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] shadow-xs">
              <img
                src={demoConcert1}
                alt="Live arena stage lighting on EventEase"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>

            <div className="space-y-2.5">
              <p className="inline-flex items-center rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#6D35D4]">
                India Live Discovery
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#171717]">
                Cinema premieres, stand-up comedy &amp; live concerts in one place
              </h2>
              <p className="text-sm leading-relaxed text-[#666477]">
                Explore upcoming shows across Mumbai, Delhi NCR, Bengaluru, and Pune with real-time
                seat availability and transparent INR pricing.
              </p>
            </div>
          </div>

          <ul className="mt-6 space-y-3 border-t border-[#EAE7F0] pt-5 text-sm text-[#171717]">
            <li className="flex items-center gap-2.5">
              <Film className="h-4 w-4 shrink-0 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
              <span>Movies, stand-up comedy, concerts, theatre &amp; more</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Ticket className="h-4 w-4 shrink-0 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
              <span>Clear INR ticket pricing with zero hidden fees</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.85} aria-hidden="true" />
              <span>Instant seat lock and pre-event cancellation protection</span>
            </li>
          </ul>
        </aside>

        <div className="order-1 flex min-w-0 flex-col justify-center lg:order-2 lg:col-span-6">
          <div className="mb-6 text-center lg:text-left">
            <div className="mb-3 flex justify-center lg:justify-start">
              <BrandLogo interactive={false} size="lg" showWordmark={false} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#171717]">EventEase</h1>
            <p className="mt-1 text-sm text-[#666477]">Event ticket booking and management</p>
          </div>

          <section
            aria-labelledby="auth-card-heading"
            className="rounded-2xl border border-[#EAE7F0] bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8"
          >
            <div className="mb-6">
              <h2 id="auth-card-heading" className="text-lg font-bold text-[#171717]">
                {title}
              </h2>
              <p className="mt-1 text-sm text-[#666477]">{subtitle}</p>
            </div>

            {children}
          </section>

          <div className="mt-6 text-center text-sm text-[#666477]">{footer}</div>
        </div>
      </div>
    </main>
  );
}
