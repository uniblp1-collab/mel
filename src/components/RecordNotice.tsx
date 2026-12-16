import { useEffect } from 'react';
import { announce, useRecordNotice } from '../lib/recordNotices';
export function RecordNotice() {
  const lines = useRecordNotice((s) => s.lines);
  useEffect(() => {
    if (!lines.length) return;
    const timer = setTimeout(() => announce([]), 12000);
    return () => clearTimeout(timer);
  }, [lines]);
  if (!lines.length) return null;
  return (
    <aside
      role="status"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-h-[45dvh] max-w-md overflow-auto rounded-2xl border border-accent bg-surface p-4 shadow-xl"
    >
      <button
        className="float-right size-11 text-xl"
        aria-label="Закрыть уведомление"
        onClick={() => announce([])}
      >
        ×
      </button>
      <strong className="text-accent">
        {lines.length === 1 ? 'Новый рекорд!' : 'Новые рекорды · ' + lines.length}
      </strong>
      {lines.map((line, i) => (
        <p key={i} className="mt-1 break-words text-sm">
          {line}
        </p>
      ))}
    </aside>
  );
}
