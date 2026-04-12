import { useEffect, useState } from 'react';

const TIMEOUT = 5000;

export default function UndoToast({ deletedTeam, onUndo, onDismiss }) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / TIMEOUT) * 100);
      setProgress(pct);
      if (pct > 0) requestAnimationFrame(tick);
      else onDismiss();
    };
    const raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 animate-slide-in"
    >
      <div className="bg-slate-800 text-white rounded-2xl shadow-2xl overflow-hidden min-w-72">
        <div className="flex items-center gap-4 px-5 py-4">
          <span className="text-sm font-medium">
            &ldquo;{deletedTeam.name}&rdquo; removed
          </span>
          <button
            onClick={onUndo}
            className="ml-auto text-sm font-bold text-emerald-400 hover:text-emerald-300 transition-colors shrink-0"
          >
            Undo
          </button>
          <button
            onClick={onDismiss}
            aria-label="Dismiss"
            className="text-slate-400 hover:text-white transition-colors text-lg leading-none"
          >
            ×
          </button>
        </div>
        {/* progress bar */}
        <div className="h-1 bg-slate-700">
          <div
            className="h-full bg-emerald-400 transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
