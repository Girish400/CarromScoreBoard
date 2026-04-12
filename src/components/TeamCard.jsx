import { useRef, useCallback } from 'react';
import { safeInt } from '../utils/safeScore';
import { sounds } from '../utils/sound';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function TeamCard({ team, onScoreChange, onRemove, onNameChange, focused, onFocus, isLast, rankInfo }) {
  const scoreRef = useRef(null);

  const bump = useCallback((direction) => {
    const el = scoreRef.current;
    if (!el) return;
    const cls = direction > 0 ? 'animate-score-bump' : 'animate-score-drop';
    el.classList.remove('animate-score-bump', 'animate-score-drop');
    // Force reflow to restart animation
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
  }, []);

  const handleScore = (delta) => {
    bump(delta);
    delta > 0 ? sounds.plus() : sounds.minus();
    onScoreChange(team.id, delta);
  };

  const sanitizeName = (raw) =>
    raw.replace(/[<>"'&]/g, '').slice(0, 40);

  const handleNameChange = (e) => {
    onNameChange(team.id, sanitizeName(e.target.value));
  };

  return (
    <div
      role="region"
      aria-label={`${team.name} score card`}
      onClick={onFocus}
      className={`
        relative flex flex-col items-center bg-white rounded-2xl shadow-lg p-8 gap-4
        cursor-pointer transition-all duration-200 animate-card-enter
        ${focused ? 'ring-4 ring-blue-400 ring-offset-2 shadow-blue-100' : 'hover:shadow-xl'}
      `}
    >
      {/* Remove button */}
      <button
        onClick={(e) => { e.stopPropagation(); onRemove(team.id); }}
        disabled={isLast}
        aria-label={`Remove ${team.name}`}
        title={isLast ? 'Cannot remove the last team' : `Remove ${team.name}`}
        className={`
          absolute top-3 right-3 w-8 h-8 rounded-full font-bold text-lg leading-none transition-colors
          ${isLast
            ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
            : 'bg-slate-100 text-slate-500 hover:bg-red-500 hover:text-white'}
        `}
      >
        ×
      </button>

      {/* Keyboard-focus indicator */}
      {focused && (
        <span className="absolute top-3 left-3 text-xs font-bold text-blue-400 select-none">
          ACTIVE
        </span>
      )}

      {/* Team name input */}
      <label htmlFor={`team-name-${team.id}`} className="sr-only">
        Team name
      </label>
      <input
        id={`team-name-${team.id}`}
        type="text"
        maxLength={40}
        value={team.name}
        onChange={handleNameChange}
        onClick={(e) => e.stopPropagation()}
        aria-label="Team name"
        className="w-4/5 border-b-4 border-slate-100 focus:border-blue-400 outline-none text-center
                   font-extrabold text-2xl text-slate-700 pb-1 transition-colors bg-transparent"
      />

      {/* Score controls */}
      <div className="flex items-center justify-between w-full px-2 gap-4">
        <button
          onClick={(e) => { e.stopPropagation(); handleScore(-1); }}
          aria-label={`Decrease ${team.name} score`}
          className="w-24 h-24 rounded-full bg-red-500 text-white text-5xl font-bold
                     flex items-center justify-center shadow-md
                     active:scale-90 hover:bg-red-600 transition-all duration-100"
        >
          −
        </button>

        <div className="flex-1 flex flex-col items-center">
          <div
            ref={scoreRef}
            role="status"
            aria-live="polite"
            aria-label={`${team.name} score: ${team.score}`}
            className="text-8xl font-black text-slate-800 select-none tabular-nums"
          >
            {team.score}
          </div>
          {rankInfo && team.score !== 0 && (
            <span className="mt-1 text-sm font-bold text-slate-500 select-none">
              {MEDALS[rankInfo.rank] ?? '🏅'} {rankInfo.ordinal} Place
            </span>
          )}
        </div>

        <button
          onClick={(e) => { e.stopPropagation(); handleScore(1); }}
          aria-label={`Increase ${team.name} score`}
          className="w-24 h-24 rounded-full bg-emerald-500 text-white text-5xl font-bold
                     flex items-center justify-center shadow-md
                     active:scale-90 hover:bg-emerald-600 transition-all duration-100"
        >
          +
        </button>
      </div>
    </div>
  );
}
