import { useState, useRef, useEffect } from 'react';

export default function EditableTitle({ value, onChange }) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.select();
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    if (!value.trim()) onChange('Score Board');
  };

  const handleKey = (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') { onChange(value); setEditing(false); }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        maxLength={40}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[<>"'&]/g, ''))}
        onBlur={commit}
        onKeyDown={handleKey}
        aria-label="Game name"
        className="text-5xl font-black text-slate-800 tracking-tight text-center bg-transparent
                   border-b-4 border-blue-400 outline-none w-full max-w-lg mx-auto block pb-1"
      />
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      title="Click to edit game name"
      aria-label={`Game name: ${value}. Click to edit.`}
      className="group relative text-5xl font-black text-slate-800 tracking-tight
                 hover:text-blue-600 transition-colors cursor-text"
    >
      {value}
      <span className="absolute -top-2 -right-7 text-xs text-blue-400 opacity-0
                       group-hover:opacity-100 transition-opacity font-normal tracking-normal">
        ✏️
      </span>
    </button>
  );
}
