import type { ReactNode } from 'react';

interface DashboardCardProps {
  title: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export default function DashboardCard({
  title,
  actions,
  className = '',
  children,
}: DashboardCardProps) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-2xl border border-line bg-card shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pt-5 pb-4">
        <h2 className="text-lg leading-tight font-bold tracking-tight text-ink">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
