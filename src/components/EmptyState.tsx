import type { ReactNode } from 'react';

interface Props {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-surface border border-white/8 px-5 py-7 text-center">
      <p className="text-[18px] font-extrabold text-chalk">{title}</p>
      <p className="max-w-xs text-[13px] leading-[1.5] text-muted">{description}</p>
      {action}
    </div>
  );
}
