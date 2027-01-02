import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader } from './card';

export function AuthLayout({ brand, title, description, children }: {
  brand: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return <main data-auth-layout className="relative isolate grid min-h-svh place-items-center bg-auth-canvas px-4 py-10 text-text sm:px-8 sm:py-16">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,var(--color-auth-glow),transparent_68%)]" />
      <div className="absolute inset-0 mx-auto max-w-5xl bg-[linear-gradient(to_right,var(--color-auth-grid)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-auth-grid)_1px,transparent_1px)] bg-size-[32px_32px] bg-center [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_69%)]" />
    </div>
    <Card className="w-full max-w-[408px] gap-6 overflow-visible rounded-3xl border border-border p-5 shadow-[0_20px_60px_-28px_#2f536c50] ring-0 sm:p-8">
      <CardHeader className="gap-2 px-0">
        <div className="mb-2 flex items-center gap-2.5">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-selected text-primary">
            <span className="size-3 rotate-45 rounded-[3px] border-2 border-current" />
          </span>
          <span className="text-sm font-semibold">{brand}</span>
        </div>
        <h1 className="text-[18px]/6 font-semibold tracking-[-0.02em]">{title}</h1>
        {description && <CardDescription className="text-sm/6">{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4 px-0 text-sm/6">{children}</CardContent>
    </Card>
  </main>;
}
