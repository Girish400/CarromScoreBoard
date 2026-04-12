import { useState, useEffect } from 'react';

export default function DateTimeBar() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const date = now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const time = now.toLocaleTimeString();

  return (
    <p className="text-slate-500 text-sm mb-6 tracking-wide" aria-live="off">
      <span className="font-semibold text-slate-700">{date}</span>
      <span className="mx-2 text-slate-300">|</span>
      <span className="font-semibold text-slate-700">{time}</span>
    </p>
  );
}
