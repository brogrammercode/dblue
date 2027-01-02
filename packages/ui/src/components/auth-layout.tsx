import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from './card';

export function AuthLayout({ brand, title, description, footer, children }: {
  brand: string;
  title: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return <main data-auth-layout className="relative isolate grid min-h-svh place-items-center bg-auth-canvas px-4 py-10 text-text sm:px-8 sm:py-16">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--color-auth-grid)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-auth-grid)_1px,transparent_1px)] bg-size-[48px_48px] bg-center [mask-image:radial-gradient(ellipse_at_center,black_28%,transparent_76%)]" />
    </div>
    <Card className="w-full max-w-[436px] gap-0 overflow-hidden rounded-[16px] border border-border bg-surface p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03),0_12px_32px_-16px_rgba(0,0,0,0.09)] ring-0">
      <CardHeader className="justify-items-center gap-2 px-6 pt-7 pb-5 text-center sm:px-7">
        <div className="mb-1 inline-flex items-center gap-2 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-[13px]/4 font-medium text-text shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span aria-hidden="true" className="size-2.5 rotate-45 rounded-[2px] border-[1.75px] border-current" />
          <span>{brand}</span>
        </div>
        <h1 className="text-[18px]/6 font-semibold tracking-[-0.02em] text-text">{title}</h1>
        {description && <CardDescription className="text-[13px]/5 text-text-muted">{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4 px-6 pb-7 text-[13px]/5 sm:px-7">{children}</CardContent>
      {footer && <CardFooter className="justify-center rounded-b-[16px] border-t border-auth-footer-border bg-auth-footer px-6 py-4 text-center text-[13px]/5 text-text-muted sm:px-7">{footer}</CardFooter>}
    </Card>
  </main>;
}
