import type { ReactNode } from 'react';
import { BrandLogo } from '../branding/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-3 flex justify-center">
            <BrandLogo interactive={false} size="lg" showWordmark={false} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">EventEase</h1>
          <p className="mt-1 text-sm text-slate-600">Event ticket booking and management</p>
        </div>

        <section
          aria-labelledby="auth-card-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <div className="mb-6">
            <h2 id="auth-card-heading" className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          </div>

          {children}
        </section>

        <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>
      </div>
    </main>
  );
}
