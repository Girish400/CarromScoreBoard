import { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { safeInt } from './utils/safeScore';
import { sounds } from './utils/sound';
import TeamCard from './components/TeamCard';
import ConfirmModal from './components/ConfirmModal';
import UndoToast from './components/UndoToast';
import DateTimeBar from './components/DateTimeBar';
import './index.css';

const MIN_TEAMS = 1;

function makeTeam(id, name) {
  return { id, name, score: 0 };
}

const DEFAULT_TEAMS = [makeTeam(1, 'Team 1'), makeTeam(2, 'Team 2')];

export default function App() {
  const [teams, setTeams] = useLocalStorage('scoreboard-teams', DEFAULT_TEAMS);
  const [counter, setCounter] = useLocalStorage('scoreboard-counter', DEFAULT_TEAMS.length);

  // Focused team id for keyboard shortcuts
  const [focusedId, setFocusedId] = useState(null);

  // Custom modal: { message, onConfirm }
  const [modal, setModal] = useState(null);

  // Undo-delete stack: [{ team, index }]
  const [undoStack, setUndoStack] = useState([]);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const openModal = (message, onConfirm) => setModal({ message, onConfirm });
  const closeModal = () => setModal(null);

  // ─── Score ────────────────────────────────────────────────────────────────

  const changeScore = useCallback((id, delta) => {
    setTeams((prev) =>
      prev.map((t) => t.id === id ? { ...t, score: safeInt(t.score) + delta } : t)
    );
  }, [setTeams]);

  // ─── Name ─────────────────────────────────────────────────────────────────

  const changeName = useCallback((id, name) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === id ? { ...t, name } : t))
    );
  }, [setTeams]);

  // ─── Add team ─────────────────────────────────────────────────────────────

  const addTeam = () => {
    const next = counter + 1;
    setCounter(next);
    setTeams((prev) => [...prev, makeTeam(next, `Team ${next}`)]);
    sounds.add();
  };

  // ─── Remove team ──────────────────────────────────────────────────────────

  const removeTeam = useCallback((id) => {
    if (teams.length <= MIN_TEAMS) return;
    const idx = teams.findIndex((t) => t.id === id);
    const deleted = teams[idx];

    setTeams((prev) => prev.filter((t) => t.id !== id));
    sounds.remove();
    setUndoStack([{ team: deleted, index: idx }]);
    if (focusedId === id) setFocusedId(null);
  }, [teams, focusedId, setTeams]);

  // ─── Undo delete ──────────────────────────────────────────────────────────

  const undoDelete = () => {
    const [top, ...rest] = undoStack;
    if (!top) return;
    setTeams((prev) => {
      const next = [...prev];
      next.splice(top.index, 0, top.team);
      return next;
    });
    setUndoStack(rest);
  };

  const dismissUndo = useCallback(() => setUndoStack([]), []);

  // ─── Reset all ────────────────────────────────────────────────────────────

  const resetAll = () => {
    openModal('Reset all teams and scores?', () => {
      setTeams(DEFAULT_TEAMS);
      setCounter(DEFAULT_TEAMS.length);
      setFocusedId(null);
      sounds.reset();
      closeModal();
    });
  };

  // ─── Keyboard shortcuts ───────────────────────────────────────────────────
  // + / =   → increment focused team score
  // - / _   → decrement focused team score
  // Tab     → cycle focus forward through teams
  // Shift+Tab → cycle focus backward
  // Escape  → clear focus

  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT') return; // let inputs type freely
      if (modal) return;                         // modal owns keyboard

      switch (e.key) {
        case '+':
        case '=':
          if (focusedId !== null) {
            changeScore(focusedId, 1);
            sounds.plus();
            e.preventDefault();
          }
          break;
        case '-':
        case '_':
          if (focusedId !== null) {
            changeScore(focusedId, -1);
            sounds.minus();
            e.preventDefault();
          }
          break;
        case 'Tab':
          if (teams.length > 0) {
            e.preventDefault();
            setFocusedId((prev) => {
              const ids = teams.map((t) => t.id);
              if (prev === null) return e.shiftKey ? ids[ids.length - 1] : ids[0];
              const idx = ids.indexOf(prev);
              return e.shiftKey
                ? ids[(idx - 1 + ids.length) % ids.length]
                : ids[(idx + 1) % ids.length];
            });
          }
          break;
        case 'Escape':
          setFocusedId(null);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [focusedId, modal, teams, changeScore]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <header className="text-center mb-2">
          <h1 className="text-5xl font-black text-slate-800 tracking-tight mb-1">
            Score Board
          </h1>
          <DateTimeBar />
        </header>

        {/* Keyboard hint */}
        <div className="text-center text-xs mb-5 h-5" aria-live="polite">
          {focusedId !== null ? (
            <span className="text-blue-500 font-medium animate-fade-in">
              Press{' '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">+</kbd>
              {' / '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">−</kbd>
              {' to score · '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">Tab</kbd>
              {' to switch · '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">Esc</kbd>
              {' to deselect'}
            </span>
          ) : (
            <span className="text-slate-400">Click a card to enable keyboard shortcuts</span>
          )}
        </div>

        {/* Teams grid */}
        <main>
          <div
            className="grid gap-6 sm:grid-cols-2"
            aria-label="Teams"
          >
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                focused={focusedId === team.id}
                onFocus={() => setFocusedId(team.id)}
                isLast={teams.length <= MIN_TEAMS}
                onScoreChange={changeScore}
                onRemove={removeTeam}
                onNameChange={changeName}
              />
            ))}
          </div>
        </main>

        {/* Action bar */}
        <div className="flex gap-4 justify-center flex-wrap mt-8">
          <button
            onClick={addTeam}
            aria-label="Add a new team"
            className="px-8 py-4 rounded-full bg-blue-500 text-white font-bold text-lg
                       shadow-md hover:bg-blue-600 hover:-translate-y-0.5 active:scale-95
                       transition-all duration-150"
          >
            + Add Team
          </button>
          <button
            onClick={resetAll}
            aria-label="Reset all teams and scores"
            className="px-8 py-4 rounded-full bg-slate-600 text-white font-bold text-lg
                       shadow-md hover:bg-slate-700 hover:-translate-y-0.5 active:scale-95
                       transition-all duration-150"
          >
            Reset All
          </button>
        </div>
      </div>

      {/* Confirm modal */}
      {modal && (
        <ConfirmModal
          message={modal.message}
          onConfirm={modal.onConfirm}
          onCancel={closeModal}
        />
      )}

      {/* Undo toast */}
      {undoStack.length > 0 && (
        <UndoToast
          deletedTeam={undoStack[0].team}
          onUndo={undoDelete}
          onDismiss={dismissUndo}
        />
      )}
    </div>
  );
}
