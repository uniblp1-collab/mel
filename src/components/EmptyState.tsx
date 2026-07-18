import type { ReactNode } from 'react';

interface Props {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/8 px-6 py-10 text-center">
      <p className="text-[15px] font-semibold text-chalk">{title}</p>
      <p className="max-w-xs text-[13px] leading-relaxed text-muted">{description}</p>
      {action}
    </div>
  );
}
